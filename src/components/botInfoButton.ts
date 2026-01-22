import { BaseComponent, type ComponentContext } from "../handlers/componentHandler";
import { EmbedBuilder, Colors, MessageFlags } from "discord.js";

export default class BotInfoButton extends BaseComponent {
    public override customId = "bot_info";
    public override type: "BUTTON" = "BUTTON";

    public override async execute(ctx: ComponentContext): Promise<void> {
        const { interaction, client } = ctx;

        if (!interaction.isButton()) return;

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

        if (interaction.replied || interaction.deferred) {
            await interaction.editReply({ embeds: [embed] });
        } else {
            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
    }
}
