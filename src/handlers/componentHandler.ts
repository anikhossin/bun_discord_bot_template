import {
    ButtonInteraction,
    Client,
    Collection,
    Colors,
    EmbedBuilder,
    MessageFlags,
    ModalSubmitInteraction,
    StringSelectMenuInteraction,
} from "discord.js";
import path from "path";
import fs from "fs";
import logger from "../utils/logger";
import Logger from "../utils/logger";


// Context interface for component execution
export interface ComponentContext {
    client: Client;
    interaction:
    | ButtonInteraction
    | ModalSubmitInteraction
    | StringSelectMenuInteraction;
}

// Base component interface
export interface Component {
    // The custom ID or prefix for the component
    customId: string;

    // Optional: if true, will match any customId that starts with the specified customId (for dynamic IDs)
    isPrefixMatch?: boolean;

    // Optional: component type (button, modal, select)
    type?: "BUTTON" | "MODAL" | "SELECT_MENU";

    // Whether the component is enabled
    enabled?: boolean;

    // Optional: cooldown in seconds
    cooldown?: number;

    // Component execution function
    execute: (context: ComponentContext) => Promise<void> | void;

    // Optional hooks
    beforeExecute?: (context: ComponentContext) => Promise<boolean> | boolean;
    afterExecute?: (context: ComponentContext) => Promise<void> | void;
}

// Component handler interface
export interface ComponentHandler {
    register(component: Component): void;
    getComponent(customId: string): Component | undefined;
    execute(
        interaction:
            | ButtonInteraction
            | ModalSubmitInteraction
            | StringSelectMenuInteraction
    ): Promise<void>;
}

// Component-level cooldown system - tracks cooldowns per user per component
const componentCooldowns = new Map<
    string,
    { timestamp: number; userId: string; customId: string }
>();

function checkUserCooldown(
    userId: string,
    componentCooldown: number,
    customId: string
): { isOnCooldown: boolean; secondsLeft: number } {
    const now = Date.now();
    const cooldownKey = `${userId}:${customId}`;
    const lastUsed = componentCooldowns.get(cooldownKey);

    if (lastUsed && now - lastUsed.timestamp < 1000 * componentCooldown) {
        const secondsLeft = Math.ceil(
            (1000 * componentCooldown - (now - lastUsed.timestamp)) / 1000
        );
        return { isOnCooldown: true, secondsLeft };
    }

    // Set the cooldown for this user-component combination
    componentCooldowns.set(cooldownKey, { timestamp: now, userId, customId });

    // Clean up the cooldown after the specified time
    setTimeout(() => {
        componentCooldowns.delete(cooldownKey);
    }, 1000 * componentCooldown);

    return { isOnCooldown: false, secondsLeft: 0 };
}

export class InteractionComponentHandler implements ComponentHandler {
    private readonly client: Client;
    private readonly components: Collection<string, Component>;
    private readonly componentsPath: string;

    constructor(client: Client) {
        this.client = client;
        this.components = new Collection<string, Component>();

        // Use dist directory when running compiled code, src when developing
        this.componentsPath = path.join(__dirname, "..", "components");

        // Initialize components when handler is created
        this.loadComponents();

        // Set up interaction handling
        this.client.on("interactionCreate", async (interaction) => {
            // Handle button interactions
            if (interaction.isButton()) {
                await this.execute(interaction);
            }

            // Handle select menu interactions - updated to support StringSelectMenu
            else if (interaction.isStringSelectMenu()) {
                await this.execute(interaction as StringSelectMenuInteraction);
            }
            // Legacy support for SelectMenu if needed
            else if (interaction.isStringSelectMenu()) {
                await this.execute(interaction);
            }

            // Handle modal submit interactions
            else if (interaction.isModalSubmit()) {
                await this.execute(interaction);
            }
        });
    }

    /**
     * Register a single component
     */
    public register(component: Component): void {
        if (this.components.has(component.customId)) {
            Logger.warning(
                `Component with customId '${component.customId}' is already registered. Overwriting.`
            );
        }
        this.components.set(component.customId, component);
    }

    /**
     * Get all registered components
     */
    public getComponents(): Component[] {
        return [...this.components.values()];
    }

    /**
     * Get a component by customId
     */
    public getComponent(customId: string): Component | undefined {
        // First check for exact match
        const exactMatch = this.components.get(customId);
        if (exactMatch) return exactMatch;

        // If no exact match, check for prefix matches
        // Find the component with the longest matching prefix to avoid conflicts
        let bestMatch: Component | undefined;
        let longestPrefixLength = 0;

        // Sort components by customId length (descending) to prioritize longer matches
        const sortedComponents = Array.from(this.components.values())
            .filter((component) => component.isPrefixMatch)
            .sort((a, b) => b.customId.length - a.customId.length);

        for (const component of sortedComponents) {
            if (customId.startsWith(component.customId)) {
                // For prefix matching, ensure we have a proper boundary
                // Either the customId matches exactly or is followed by a delimiter
                const nextChar = customId[component.customId.length];
                if (
                    nextChar === undefined ||
                    nextChar === "~" ||
                    nextChar === "_" ||
                    nextChar === "-"
                ) {
                    const prefixLength = component.customId.length;
                    if (prefixLength > longestPrefixLength) {
                        longestPrefixLength = prefixLength;
                        bestMatch = component;
                        break; // Since we sorted by length, first match is the best match
                    }
                }
            }
        }

        return bestMatch;
    }

    /**
     * Load all components from the Components directory
     */
    private async loadComponents(): Promise<void> {
        // Create the directory if it doesn't exist
        if (!fs.existsSync(this.componentsPath)) {
            fs.mkdirSync(this.componentsPath, { recursive: true });
            Logger.info(`Created components directory: ${this.componentsPath}`);
            return;
        }

        try {
            // Recursively find all component files
            await this.loadComponentsFromDirectory(this.componentsPath);
            Logger.info(`Loaded ${this.components.size} components.`);
        } catch (error) {   
            Logger.error(`Error loading components: ${error}`);
        }
    }

    /**
     * Recursively load components from a directory
     */
    private async loadComponentsFromDirectory(
        directoryPath: string
    ): Promise<void> {
        if (!fs.existsSync(directoryPath)) {
            return;
        }

        const files = fs.readdirSync(directoryPath);

        let successCount = 0;
        let errorCount = 0;
        let skippedCount = 0;
        let errorFiles: { file: string; error: Error }[] = [];

        for (const file of files) {
            const filePath = path.join(directoryPath, file);
            const stat = fs.statSync(filePath);

            if (stat.isDirectory()) {
                // Recursively load components from subdirectories
                await this.loadComponentsFromDirectory(filePath);
            } else {
                if (
                    file.endsWith(".js") ||
                    (file.endsWith(".ts") && !file.endsWith(".d.ts"))
                ) {
                    try {
                        // Skip index files
                        if (file === "index.js" || file === "index.ts") continue;

                        // Import the component file using require for CommonJS compatibility
                        const absolutePath = path.resolve(filePath);
                        const componentModule = require(absolutePath);
                        const ComponentClass =
                            componentModule.default?.default ||
                            componentModule.default ||
                            componentModule;

                        // Check if it's a class and instantiate it, or use as-is if it's already an object
                        let component: Component;
                        if (
                            typeof ComponentClass === "function" &&
                            ComponentClass.prototype
                        ) {
                            // It's a class, instantiate it
                            component = new ComponentClass();
                        } else {
                            // It's already an object/instance
                            component = ComponentClass as Component;
                        }

                        // Check if the imported module has a valid component structure
                        if (component.customId && typeof component.execute === "function") {
                            this.register(component);
                            successCount++;
                        } else {
                            Logger.warning(`Invalid component structure in file: ${filePath}`);
                            skippedCount++;
                            errorFiles.push({
                                file: filePath,
                                error: new Error("Invalid component structure"),
                            });
                        }
                    } catch (error) {
                        logger.error(
                            `Error loading component from file ${filePath}: ${error}`
                        );
                        errorCount++;
                        errorFiles.push({ file: filePath, error: error as Error });
                    }
                }
            }
        }
    }

    /**
     * Handle an interaction
     */
    public async execute(
        interaction:
            | ButtonInteraction
            | ModalSubmitInteraction
            | StringSelectMenuInteraction
    ): Promise<void> {
        const customId = interaction.customId;
        const component = this.getComponent(customId);

        if (!component) {
            Logger.warning(`No handler found for component with customId: ${customId}`);
            return;
        }

        // Check if component is enabled
        if (component.enabled === false) {
            await interaction.reply({
                content: "This component is currently disabled.",
                flags: "Ephemeral",
            });
            return;
        }

        try {
            // Create component context
            const context = {
                client: this.client,
                interaction,
            };

            // Run pre-execution hook if it exists
            if (component.beforeExecute) {
                const shouldContinue = await component.beforeExecute(context);
                if (!shouldContinue) {
                    return;
                }
            }

            if (component.cooldown) {
                const { isOnCooldown, secondsLeft } = checkUserCooldown(
                    interaction.user.id,
                    component.cooldown,
                    customId
                );
                if (isOnCooldown) {
                    await interaction.reply({
                        content: `You are on cooldown. Please try again later. Cooldown: ${secondsLeft} seconds left`,
                        flags: "Ephemeral",
                    });
                    return;
                }
            }

            // Execute the component
            await component.execute(context);

            // Run post-execution hook if it exists
            if (component.afterExecute) {
                await component.afterExecute(context);
            }
        } catch (error) {
            logger.error(`Error executing component ${customId}: ${error}`);

            // If the interaction hasn't been replied to yet, send an error message
            if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({
                    content: "There was an error processing this interaction.",
                    flags: "Ephemeral",
                });
            } else if (interaction.deferred && !interaction.replied) {
                await interaction.editReply({
                    content: "There was an error processing this interaction.",
                });
            }
        }
    }
}

export abstract class BaseComponent implements Component {
    public abstract customId: string;
    public isPrefixMatch?: boolean;
    public type?: "BUTTON" | "MODAL" | "SELECT_MENU";
    public enabled?: boolean;
    public cooldown?: number;

    public abstract execute(context: ComponentContext): Promise<void> | void;
    public beforeExecute?(context: ComponentContext): Promise<boolean> | boolean;
    public afterExecute?(context: ComponentContext): Promise<void> | void;

    public async sendSuccessEmbed(
        interaction:
            | ButtonInteraction
            | ModalSubmitInteraction
            | StringSelectMenuInteraction,
        message: string
    ): Promise<void> {
        const embed = new EmbedBuilder()
            .setColor(Colors.Green)
            .setDescription(`✅ ${message}`);

        if (interaction.replied || interaction.deferred) {
            await interaction.editReply({ embeds: [embed] });
        } else {
            await interaction.reply({ embeds: [embed] });
        }
    }

    public async sendErrorEmbed(
        interaction:
            | ButtonInteraction
            | ModalSubmitInteraction
            | StringSelectMenuInteraction,
        message: string
    ): Promise<void> {
        const embed = new EmbedBuilder()
            .setColor(Colors.Red)
            .setDescription(`❌ ${message}`);

        if (interaction.replied || interaction.deferred) {
            await interaction.editReply({ embeds: [embed], });
        } else {
            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
    }
}