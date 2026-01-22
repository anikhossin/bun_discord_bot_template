import { BaseCommand, type CommandContext } from "../handlers/slashCommandHandler";
import { PermissionLevel } from "../types/permissions";
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, Colors } from "discord.js";

export default class PingCommand extends BaseCommand {
    public name: "ping" = "ping";
    public description: "Ping the bot" = "Ping the bot";
    public permission = { level: PermissionLevel.USER };

    public override async execute(ctx: CommandContext): Promise<void> {
        const { interaction, client } = ctx;

        const ping = client.ws.ping;
        const latency = Date.now() - interaction.createdTimestamp;

        const button = new ButtonBuilder()
            .setCustomId("bot_info")
            .setLabel("Bot Info")
            .setStyle(ButtonStyle.Primary)
            .setEmoji("🤖");

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(button);

        const embed = new EmbedBuilder()
            .setColor(Colors.Green)
            .setDescription(`✅ Ping: ${ping}ms\nLatency: ${latency}ms`);

        await interaction.reply({ embeds: [embed], components: [row] });
    }
}