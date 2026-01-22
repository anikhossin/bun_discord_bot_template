import { BaseCommand, type CommandContext } from "../handlers/slashCommandHandler";
import { PermissionLevel } from "../types/permissions";
import { EmbedBuilder, Colors, ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";

export default class InfoCommand extends BaseCommand {
    public name: "info" = "info";
    public description: "Get information about the bot" = "Get information about the bot";
    public permission = { level: PermissionLevel.USER };

    public override async execute(ctx: CommandContext): Promise<void> {
        const { interaction, client } = ctx;

        const uptime = process.uptime();
        const uptimeSeconds = Math.floor(uptime % 60);
        const uptimeMinutes = Math.floor((uptime / 60) % 60);
        const uptimeHours = Math.floor((uptime / (60 * 60)) % 24);
        const uptimeDays = Math.floor(uptime / (60 * 60 * 24));

        const uptimeString = `${uptimeDays}d ${uptimeHours}h ${uptimeMinutes}m ${uptimeSeconds}s`;

        const embed = new EmbedBuilder()
            .setColor(Colors.Blue)
            .setTitle("🤖 Bot Information")
            .setThumbnail(client.user?.displayAvatarURL() || null)
            .addFields(
                {
                    name: "Bot Name",
                    value: client.user?.username || "Unknown",
                    inline: true,
                },
                {
                    name: "Bot ID",
                    value: client.user?.id || "Unknown",
                    inline: true,
                },
                {
                    name: "Servers",
                    value: client.guilds.cache.size.toString(),
                    inline: true,
                },
                {
                    name: "Users",
                    value: client.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0).toString(),
                    inline: true,
                },
                {
                    name: "Uptime",
                    value: uptimeString,
                    inline: true,
                },
                {
                    name: "Ping",
                    value: `${client.ws.ping}ms`,
                    inline: true,
                }
            )
            .setTimestamp()
            .setFooter({
                text: `Requested by ${interaction.user.username}`,
                iconURL: interaction.user.displayAvatarURL(),
            });

        const button = new ButtonBuilder()
            .setCustomId("bot_info")
            .setLabel("Refresh Info")
            .setStyle(ButtonStyle.Primary)
            .setEmoji("🔄");

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(button);

        if (interaction.replied || interaction.deferred) {
            await interaction.editReply({ embeds: [embed], components: [row] });
        } else {
            await interaction.reply({ embeds: [embed], components: [row] });
        }
    }
}
