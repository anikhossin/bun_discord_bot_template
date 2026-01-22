import { Client, GatewayIntentBits } from "discord.js";
import { EventHandler } from "./handlers/eventHandler";


const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
    ]
});

client._eventHandler = new EventHandler(client);

client.login(process.env.TOKEN);