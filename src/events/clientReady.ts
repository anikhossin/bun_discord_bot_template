import type { Client } from "discord.js";
import { BaseEvent } from "../handlers/eventHandler";
import Logger from "../utils/logger";


export default class ClientReadyEvent extends BaseEvent<"clientReady"> {
    public name: "clientReady" = "clientReady";
    public override once?: boolean = true;


    public override async execute(client: Client): Promise<void> {

        Logger.info(`Loading instances...`)

        const eventHandler = client._eventHandler;

        if (!eventHandler) {
            Logger.error(`Event handler not found!`)
            return;
        }

        await eventHandler.getSlashCommandHandler().registerCommandsWithDiscord();

        Logger.success(`Initialized event handler.`)
        Logger.info(`Logged in as ${client.user?.tag}`)
    }

}