import {

    ApplicationCommandOptionType,
    ChatInputCommandInteraction,
    AutocompleteInteraction,
    Client,
    Guild,
    GuildMember,
    Collection,
    REST,

    Routes,
    PermissionFlagsBits,
    EmbedBuilder,
    MessageFlags,
    Colors,
} from "discord.js";
import path from "path";
import fs from "fs";
import type {
    ApplicationCommandOptionAllowedChannelTypes,
    ApplicationCommandDataResolvable,
} from "discord.js";
import Logger from "../utils/logger";
import authManager from "../utils/authManager";
import { PermissionLevel } from "../types/permissions";


export interface CommandContext {
    client: Client;
    interaction: ChatInputCommandInteraction;
    guild: Guild | null;
    member: GuildMember | null;
}

export interface AutocompleteContext {
    client: Client;
    interaction: AutocompleteInteraction;
    guild: Guild | null;
    member: GuildMember | null;
}

export type CommandOptionType = ApplicationCommandOptionType;

export interface CommandOption {
    name: string;
    description: string;
    type: CommandOptionType;
    required?: boolean;
    choices?: Array<{
        name: string;
        value: string | number;
    }>;
    options?: CommandOption[];
    autocomplete?: boolean;
    channel_types?: ApplicationCommandOptionAllowedChannelTypes[];
}

export interface Command {
    name: string;
    description: string;
    permission: {
        level: PermissionLevel;
    }
    options?: CommandOption[];
    cooldown?: number;
    execute: (context: CommandContext) => Promise<void>;
    autocomplete?: (context: AutocompleteContext) => Promise<void>;
}

export interface CommandHandler {
    register(command: Command): void;
    execute(context: ChatInputCommandInteraction): Promise<void>;
    getCommands(): Command[];
    getCommand(name: string): Command | undefined;
}

const userCooldown = new Map<
    string,
    { timestamp: number; commandName: string }
>();

function checkUserCooldown(
    userId: string,
    commandCooldown: number,
    commandName: string
) {
    const now = Date.now();
    const lastUsed = userCooldown.get(userId);
    if (lastUsed && now - lastUsed.timestamp < 1000 * commandCooldown) {
        return false;
    }
    userCooldown.set(userId, { timestamp: now, commandName });
    setTimeout(() => {
        userCooldown.delete(userId);
    }, 1000 * commandCooldown);
    return true;
}

export class SlashCommandHandler implements CommandHandler {
    private readonly client: Client;
    private readonly commands: Collection<string, Command>;
    private readonly commandsPath: string;
    private readonly rest: REST;

    constructor(client: Client) {
        this.client = client;
        this.commands = new Collection<string, Command>();
        this.commandsPath = path.join(__dirname, "..", "commands");
        this.rest = new REST({ version: "10" }).setToken(
            process.env.TOKEN as string
        );

        this.loadCommands();
        this.setupAutocompleteHandler();
    }

    public register(command: Command): void {
        if (this.commands.has(command.name)) {
            Logger.warning(
                `Command '${command.name}' is already registered. Overwriting...`
            );
        }
        this.commands.set(command.name, command);
    }

    public getCommands(): Command[] {
        return [...this.commands.values()];
    }

    public getCommand(name: string): Command | undefined {
        return this.commands.get(name);
    }

    private async loadCommands(): Promise<void> {
        try {
            await this.loadCommandsFromDirectory(this.commandsPath);

            Logger.info(
                `Loaded ${this.commands.size} commands from ${this.commandsPath}`
            );
        } catch (error) {
            Logger.error(`Failed to load commands: ${error}`);
        }
    }

    private async loadCommandsFromDirectory(directory: string): Promise<void> {
        if (!fs.existsSync(directory)) {
            Logger.error(`Commands directory does not exist: ${directory}`);
            return;
        }
        const files = fs.readdirSync(directory);

        let success = 0;
        let failed = 0;
        let failedErros: { name: string; error: Error }[] = [];
        for (const file of files) {
            const filePath = path.join(directory, file);
            const stat = fs.statSync(filePath);

            if (stat.isDirectory()) {
                await this.loadCommandsFromDirectory(filePath);
            } else if (
                file.endsWith(".js") ||
                (file.endsWith(".ts") && !file.endsWith(".d.ts"))
            ) {
                try {
                    if (file === "index.js" || file === "index.ts") {
                        continue; // Skip index files
                    }
                    // Use require for CommonJS compatibility
                    const absolutePath = path.resolve(filePath);
                    const commandModule = require(absolutePath);
                    const CommandClass =
                        commandModule.default?.default ||
                        commandModule.default ||
                        commandModule;

                    // Check if it's a class and instantiate it, or use as-is if it's already an object
                    let command: Command;
                    if (typeof CommandClass === "function" && CommandClass.prototype) {
                        // It's a class, instantiate it
                        command = new CommandClass();
                    } else {
                        // It's already an object/instance
                        command = CommandClass as Command;
                    }

                    if (
                        command &&
                        command.name &&
                        command.description &&
                        typeof command.execute === "function"
                    ) {
                        this.register(command);
                        success++;
                    } else {
                        failed++;
                        failedErros.push({
                            name: file,
                            error: new Error("Invalid command structure"),
                        });
                    }
                } catch (error) {
                    Logger.error(`Failed to load command from ${filePath}: ${error}`);
                }
            }
        }
    }

    private setupAutocompleteHandler(): void {
        this.client.on("interactionCreate", async (interaction) => {
            if (interaction.isAutocomplete()) {
                await this.handleAutocomplete(interaction);
            }
        });
    }

    private async handleAutocomplete(interaction: any): Promise<void> {
        const commandName = interaction.commandName;
        const command = this.getCommand(commandName);
        if (!command || !command.autocomplete) {
            Logger.warning(`No autocomplete handler for command: ${commandName}`);
            return;
        }
        try {
            const context: AutocompleteContext = {
                client: this.client,
                interaction,
                guild: interaction.guild,
                member: interaction.member,
            };
            await command.autocomplete(context);
        } catch (error) {
            Logger.error(
                `Failed to handle autocomplete for ${commandName}: ${error}`
            );
        }
    }

    public async registerCommandsWithDiscord(): Promise<void> {
        try {
            const commandData: ApplicationCommandDataResolvable[] =
                this.getCommands().map((cmd) => ({
                    name: cmd.name,
                    description: cmd.description,
                    // contexts: [InteractionContextType.BotDM, InteractionContextType.Guild,InteractionContextType.PrivateChannel],
                    // integrationTypes: [ApplicationIntegrationType.UserInstall],
                    ...(cmd.permission.level >= PermissionLevel.ADMIN
                        ? {
                            default_member_permissions: String(
                                PermissionFlagsBits.Administrator
                            ),
                        }
                        : {}),
                    options:
                        cmd.options?.map((option) => ({
                            name: option.name,
                            description: option.description,
                            type: option.type as number, // Ensure type matches the expected enum value
                            required: option.required,
                            choices: option.choices?.map((choice) => ({
                                name: choice.name,
                                value: choice.value,
                            })),
                            autocomplete: option.autocomplete,
                            channel_types: option.channel_types,

                            options: option.options?.map((subOption) => ({
                                name: subOption.name,
                                description: subOption.description,
                                type: subOption.type as number,
                                required: subOption.required,
                                choices: subOption.choices?.map((choice) => ({
                                    name: choice.name,
                                    value: choice.value,
                                })),
                                autocomplete: subOption.autocomplete,
                            })),
                        })) || [],
                }));
            Logger.info(`Registering ${commandData.length} commands with Discord...`);

            try {
                await this.rest.put(
                    Routes.applicationCommands(this.client.user?.id || ""),
                    { body: commandData }
                );
                Logger.info(`Successfully registered commands with Discord.`);
            } catch (error) {
                Logger.error(`Failed to register commands with Discord: ${error}`);
            }
        } catch (error) {
            Logger.error(`Failed to prepare command registration: ${error}`);
        }
    }

    public async execute(
        interaction: ChatInputCommandInteraction
    ): Promise<void> {
        const commnandName = interaction.commandName;
        const command = this.getCommand(commnandName);

        if (!command) {
            Logger.warning(`Command not found: ${commnandName}`);
            await interaction.reply({
                content: `Command not found: ${commnandName}`,
                flags: 64, // Ephemeral
            });
            return;
        }

        const context = {
            client: this.client,
            interaction,
            guild: interaction.guild,
            member:
                interaction.member && "user" in interaction.member
                    ? (interaction.member as GuildMember)
                    : null,
        };

        if (!interaction.guild) {
            await interaction.reply({
                content: "This command can only be used in a server.",
                flags: 64, // Ephemeral
            });
            return;
        }

        if (
            !(await authManager.checkPermission(
                interaction.user.id,
                interaction.guild,
                command.permission.level
            ))
        ) {
            await interaction.reply({
                content: "You do not have permission to use this command.",
                flags: 64, // Ephemeral
            });
            return;
        }

        if (
            command.cooldown &&
            !checkUserCooldown(interaction.user.id, command.cooldown, command.name)
        ) {
            await interaction.reply({
                content:
                    "You are on cooldown. Please try again later. Cooldown: " +
                    command.cooldown +
                    " seconds left",
                flags: 64, // Ephemeral
            });
            return;
        }

        try {
            await command.execute(context);
        } catch (error) {
            Logger.error(`Failed to execute command ${command.name}: ${error}`);
            if (interaction.replied || interaction.deferred) {
                await interaction.followUp({
                    content: "An error occurred while executing the command.",
                    flags: 64, // Ephemeral
                });
            } else if (interaction.replied && !interaction.deferred) {
                await interaction.reply({
                    content: "An error occurred while executing the command.",
                    flags: 64, // Ephemeral
                });
            }
        }
    }
}

export abstract class BaseCommand implements Command {
    public abstract name: string;
    public abstract description: string;
    public abstract permission: { level: PermissionLevel };
    public options?: CommandOption[];
    public cooldown?: number;

    public abstract execute(context: CommandContext): Promise<void>;
    public autocomplete?(context: AutocompleteContext): Promise<void>;

    public async sendSuccessEmbed(interaction: ChatInputCommandInteraction, message: string, flags?: MessageFlags.Ephemeral | MessageFlags.SuppressEmbeds | MessageFlags.SuppressNotifications | MessageFlags.IsComponentsV2): Promise<void> {
        const embed = new EmbedBuilder()
            .setColor(Colors.Green)
            .setDescription(`✅ ${message}`)

        if (interaction.replied || interaction.deferred) {
            await interaction.editReply({ embeds: [embed] });
        } else {
            await interaction.reply({ embeds: [embed], flags: flags });
        }
    }

    public async sendErrorEmbed(interaction: ChatInputCommandInteraction, message: string): Promise<void> {
        const embed = new EmbedBuilder()
            .setColor(Colors.Red)
            .setDescription(`❌ ${message}`)

        if (interaction.replied || interaction.deferred) {
            await interaction.editReply({ embeds: [embed] });
        } else {
            await interaction.reply({ embeds: [embed] });
        }
    }
}