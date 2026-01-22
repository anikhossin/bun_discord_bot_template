import chalk from "chalk";

class Logger {
    private static symbols = {
        info: "ℹ",
        success: "✓",
        warning: "⚠",
        error: "✖",
    };

    static info(message: string) {
        console.log(chalk.blue(`${this.symbols.info} [INFO] ${message}`));
    }

    static success(message: string) {
        console.log(chalk.green(`${this.symbols.success} [SUCCESS] ${message}`));
    }

    static warning(message: string) {
        console.log(chalk.yellow(`${this.symbols.warning} [WARNING] ${message}`));
    }

    static error(message: string) {
        console.log(chalk.red(`${this.symbols.error} [ERROR] ${message}`));
    }

    static log(message: string, type: "info" | "error" | "warning" | "success") {
        switch (type) {
            case "info":
                this.info(message);
                break;
            case "success":
                this.success(message);
                break;
            case "warning":
                this.warning(message);
                break;
            case "error":
                this.error(message);
                break;
        }
    }
}

export default Logger;