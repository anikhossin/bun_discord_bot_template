import { EventHandler } from "../handlers/eventHandler"

declare module 'discord.js' {
    interface Client {
        _eventHandler: EventHandler
    }
}