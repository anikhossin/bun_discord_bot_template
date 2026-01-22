import { Guild, GuildMember, PermissionFlagsBits } from "discord.js";
import { PermissionLevel } from "../types/permissions";

class AuthManager {
    async checkPermission(
        userId: string,
        guild: Guild,
        requiredLevel: PermissionLevel
    ): Promise<boolean> {
        try {
            const member = await guild.members.fetch(userId);
            
            if (!member) {
                return false;
            }

            // Check if user is the guild owner
            if (guild.ownerId === userId) {
                return true;
            }

            // Check based on permission level
            switch (requiredLevel) {
                case PermissionLevel.ADMIN:
                    return member.permissions.has(PermissionFlagsBits.Administrator);
                
                case PermissionLevel.MODERATOR:
                    return (
                        member.permissions.has(PermissionFlagsBits.Administrator) ||
                        member.permissions.has(PermissionFlagsBits.ManageGuild) ||
                        member.permissions.has(PermissionFlagsBits.ManageMessages) ||
                        member.permissions.has(PermissionFlagsBits.KickMembers) ||
                        member.permissions.has(PermissionFlagsBits.BanMembers)
                    );
                
                case PermissionLevel.USER:
                default:
                    return true; // Everyone can use USER level commands
            }
        } catch (error) {
            return false;
        }
    }
}

export default new AuthManager();
