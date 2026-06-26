"""Diagnóstico rápido del bot de Telegram."""
import asyncio

from app.services.telegram_bot import preparar_bot


async def main() -> None:
    info = await preparar_bot()
    if not info.get("ok"):
        print("ERROR:", info.get("error"))
        return
    print("Bot OK: @%s (id %s)" % (info["username"], info["bot_id"]))
    print("Webhook:", info.get("webhook_url") or "(ninguno — bien para polling)")
    print()
    print("Abrí t.me/%s y mandá /start o /chatid" % info["username"])
    print("Si está en grupo: agregalo y mandá /chatid (o solo agregalo, avisa solo)")


if __name__ == "__main__":
    asyncio.run(main())
