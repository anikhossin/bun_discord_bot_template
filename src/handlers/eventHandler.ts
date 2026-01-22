import { Client, type ClientEvents } from 'discord.js'
import path from 'path'
import fs from 'fs'
import { SlashCommandHandler } from './slashCommandHandler'
import logger from '../utils/logger'
import { InteractionComponentHandler } from './componentHandler'
import Logger from '../utils/logger'


interface Event<K extends keyof ClientEvents> {
    name: K;
    once?: boolean;
    execute: (client: Client, ...args: ClientEvents[K]) => void | Promise<void>;
}


export abstract class BaseEvent<K extends keyof ClientEvents> implements Event<K> {
    public abstract name: K;
    public once?: boolean;

    public abstract execute(client: Client, ...args: ClientEvents[K]): void | Promise<void>;
}


export class EventHandler {
    private readonly client: Client
    private readonly events: Map<string, Event<keyof ClientEvents>>
    private readonly eventsPath: string
    private readonly slashCommandHandler: SlashCommandHandler
    private readonly componentHandler: InteractionComponentHandler

    constructor(client: Client) {
        this.client = client
        this.events = new Map()

        // Use dist directory when running compiled code, src when developing

        this.eventsPath = path.join(__dirname, '..', 'events')

        this.slashCommandHandler = new SlashCommandHandler(client)
        this.componentHandler = new InteractionComponentHandler(client)

        // Initialize events
        this.loadEvents()

        // Set up the interactionCreate event to handle commandsd
        this.client.on('interactionCreate', async interaction => {
            if (interaction.isCommand() && interaction.isChatInputCommand()) {
                await this.slashCommandHandler.execute(interaction)
            }
        })
    }

    /**
     * Get the slash command handler
     */
    public getSlashCommandHandler(): SlashCommandHandler {
        return this.slashCommandHandler
    }
    public getComponentHandler(): InteractionComponentHandler {
        return this.componentHandler
    }

    /**
     * Load all events from the Events directory
     */
    private async loadEvents(): Promise<void> {
        // Create the directory if it doesn't exist
        if (!fs.existsSync(this.eventsPath)) {
            fs.mkdirSync(this.eventsPath, { recursive: true })
            logger.info(`Created events directory: ${this.eventsPath}`)
            return
        }

        try {
            // Find all event files
            await this.loadEventsFromDirectory(this.eventsPath)
            logger.info(`Loaded ${this.events.size} events.`)
        } catch (error) {
            logger.error(`Error loading events: ${error}`)
        }
    }

    /**
     * Recursively load events from a directory
     */
    private async loadEventsFromDirectory(directoryPath: string): Promise<void> {
        if (!fs.existsSync(directoryPath)) {
            return
        }

        const files = fs.readdirSync(directoryPath)

        for (const file of files) {
            const filePath = path.join(directoryPath, file)
            const stat = fs.statSync(filePath)

            if (stat.isDirectory()) {
                // Recursively load events from subdirectories
                await this.loadEventsFromDirectory(filePath)
            } else {
                if (
                    file.endsWith('.js') ||
                    (file.endsWith('.ts') && !file.endsWith('.d.ts'))
                ) {
                    try {
                        // Skip index files
                        if (file === 'index.js' || file === 'index.ts') continue

                        // Import the event file using require for CommonJS compatibility
                        const absolutePath = path.resolve(filePath)
                        const eventModule = require(absolutePath)
                        const EventClass =
                            eventModule.default?.default || eventModule.default || eventModule

                        // Check if it's a class and instantiate it, or use as-is if it's already an object
                        let event: Event<keyof ClientEvents>
                        if (typeof EventClass === 'function' && EventClass.prototype) {
                            // It's a class, instantiate it
                            event = new EventClass() as Event<keyof ClientEvents>
                        } else {
                            // It's already an object/instance
                            event = EventClass as Event<keyof ClientEvents>
                        }

                        // Check if the imported module has a valid event structure
                        if (event.name && typeof event.execute === 'function') {
                            this.registerEvent(event)
                            logger.info(`Loaded event: ${event.name}`)
                        } else {
                            Logger.warning(`Invalid event structure in file: ${filePath}`)
                        }
                    } catch (error) {
                        logger.error(`Error loading event from file ${filePath}: ${error}`)
                    }
                }
            }
        }
    }

    /**
     * Register an event with the client
     */
    private registerEvent<K extends keyof ClientEvents>(event: Event<K>): void {
        if (this.events.has(event.name)) {
            Logger.warning(`Event '${event.name}' is already registered. Overwriting...`)
        }

        this.events.set(event.name, event as unknown as Event<keyof ClientEvents>)

        // Register the event with Discord.js
        if (event.once) {
            this.client.once(event.name, (...args) => {
                try {
                    event.execute(this.client, ...args)
                } catch (error) {
                    logger.error(`Error in event '${event.name}': ${error}`)
                }
            })
        } else {
            this.client.on(event.name, (...args) => {
                try {
                    event.execute(this.client, ...args)
                } catch (error) {
                    logger.error(`Error in event '${event.name}': ${error}`)
                }
            })
        }
    }
}