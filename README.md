# 🤖 Discord Bot Template

A modern, feature-rich Discord bot template built with [Bun](https://bun.sh) and TypeScript. This template provides a solid foundation for building Discord bots with a clean architecture, type safety, and best practices.

## ✨ Features

- 🚀 **Built with Bun** - Lightning-fast JavaScript runtime
- 📘 **TypeScript** - Full type safety and modern JavaScript features
- 🎯 **Command Handler** - Automatic slash command registration and management
- 🎨 **Component Handler** - Support for buttons, select menus, and other interactions
- 📋 **Event Handler** - Organized event management system
- 🔐 **Permission System** - Built-in permission levels (USER, MOD, ADMIN)
- ⏱️ **Cooldown System** - Per-command cooldown support
- 📝 **Logging** - Structured logging with chalk for beautiful console output
- 🔄 **Auto-reload** - Watch mode for development with hot reload
- 🎛️ **Autocomplete Support** - Built-in autocomplete handling for commands

## 📋 Prerequisites

- [Bun](https://bun.sh) v1.3.6 or higher
- Node.js (for compatibility, though Bun is preferred)
- A Discord Bot Token ([Discord Developer Portal](https://discord.com/developers/applications))

## 🚀 Quick Start

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd bun_discord_bot_template
```

### 2. Install dependencies

```bash
bun install
```

### 3. Configure environment variables

Create a `.env` file in the root directory:

```env
TOKEN=your_discord_bot_token_here
```

### 4. Run the bot

**Development mode** (with watch):
```bash
bun run dev
```

**Production mode**:
```bash
bun run start
```

## 📁 Project Structure

```
bun_discord_bot_template/
├── src/
│   ├── commands/          # Slash commands
│   │   ├── ping.ts
│   │   └── info.ts
│   ├── components/        # Button handlers, select menus, etc.
│   │   └── botInfoButton.ts
│   ├── events/            # Discord event handlers
│   │   └── clientReady.ts
│   ├── handlers/          # Core handler classes
│   │   ├── componentHandler.ts
│   │   ├── eventHandler.ts
│   │   └── slashCommandHandler.ts
│   ├── types/             # TypeScript type definitions
│   │   ├── discord.d.ts
│   │   └── permissions.ts
│   ├── utils/             # Utility functions
│   │   ├── authManager.ts
│   │   └── logger.ts
│   └── index.ts           # Entry point
├── package.json
├── tsconfig.json
└── README.md
```

## 🛠️ Creating Commands

Commands are automatically discovered from the `src/commands/` directory. Here's how to create a new command:

```typescript
import { BaseCommand, type CommandContext } from "../handlers/slashCommandHandler";
import { PermissionLevel } from "../types/permissions";
import { EmbedBuilder, Colors } from "discord.js";

export default class MyCommand extends BaseCommand {
    public name = "mycommand";
    public description = "My awesome command";
    public permission = { level: PermissionLevel.USER };
    
    // Optional: Add command options
    public options = [
        {
            name: "input",
            description: "Some input",
            type: 3, // String type
            required: true
        }
    ];
    
    // Optional: Add cooldown (in seconds)
    public cooldown = 5;

    public override async execute(ctx: CommandContext): Promise<void> {
        const { interaction } = ctx;
        
        // Your command logic here
        await this.sendSuccessEmbed(interaction, "Command executed successfully!");
    }
}
```

### Command Options Types

- `3` - String
- `4` - Integer
- `5` - Boolean
- `6` - User
- `7` - Channel
- `8` - Role
- `10` - Number (Double)

### Permission Levels

- `PermissionLevel.USER` - Available to all users
- `PermissionLevel.MOD` - Requires moderator permissions
- `PermissionLevel.ADMIN` - Requires administrator permissions

## 🎨 Creating Components

Components (buttons, select menus) are handled in the `src/components/` directory:

```typescript
import { ButtonInteraction } from "discord.js";
import { ComponentHandler } from "../handlers/componentHandler";

export default class MyButton extends ComponentHandler {
    public customId = "my_button";

    public override async execute(interaction: ButtonInteraction): Promise<void> {
        await interaction.reply("Button clicked!");
    }
}
```

## 📝 Available Commands

- `/ping` - Check bot latency and ping
- `/info` - Get information about the bot (servers, users, uptime, etc.)

## 🔧 Configuration

### Bot Intents

The bot uses the following Discord intents (configured in `src/index.ts`):

- `Guilds` - Access to guild information
- `GuildMessages` - Access to guild messages
- `MessageContent` - Access to message content
- `GuildMembers` - Access to guild member information

Make sure these intents are enabled in your [Discord Developer Portal](https://discord.com/developers/applications).

## 🧪 Development

### Watch Mode

The bot supports hot-reload during development:

```bash
bun run dev
```

This will automatically restart the bot when you make changes to your code.

### TypeScript

The project uses strict TypeScript configuration. Make sure your code follows TypeScript best practices and passes type checking.

## 📦 Dependencies

- **discord.js** ^14.25.1 - Discord API wrapper
- **chalk** ^5.6.2 - Terminal string styling
- **@types/bun** - Bun type definitions

## 🤝 Contributing

Contributions are welcome! Feel free to open an issue or submit a pull request.

## 📄 License

This project is private. All rights reserved.

## 🙏 Acknowledgments

- Built with [Bun](https://bun.sh) - The fast JavaScript runtime
- Powered by [Discord.js](https://discord.js.org) - A powerful library for interacting with the Discord API

---

**Happy coding! 🚀**
