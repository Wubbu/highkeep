"""highkeeplabs.com/scamdle/: a new puzzle every day, refilled by the Autopilot.

Five rounds: an address (real or fake?), a message (scam or fine?), pick the real address, a file or another message,
and a hard address. Everybody gets the same puzzle on the same day. Days that are already out never change: refill()
only adds days until AHEAD days are ready, and drops those older than BEHIND days.

Fake addresses come only from fake-sites/seen.json (public threat lists, checked by fakesites.py). Real ones are in REAL.
Add messages to MSG from time to time: one is used about every 40 days.

    python3 .autopilot/scamdle.py            fills scamdle/days.js
"""
from __future__ import annotations

import datetime as dt
import difflib
import json
import random
import re
from pathlib import Path

START = dt.date(2027, 1, 1)                                 # puzzle number 1
AHEAD, BEHIND = 45, 7

# brand: (words to look for, the real address)
BRANDS = {
    "Discord": (["discordapp", "discord"], "discord.com"), "Steam": (["steamcommunity", "steampowered", "steam"], "steamcommunity.com"),
    "Roblox": (["roblox"], "roblox.com"), "PayPal": (["paypal"], "paypal.com"), "Microsoft": (["microsoftonline", "microsoft"], "microsoft.com"),
    "Apple": (["icloud", "apple"], "apple.com"), "Facebook": (["facebook"], "facebook.com"), "Instagram": (["instagram"], "instagram.com"),
    "Netflix": (["netflix"], "netflix.com"), "Coinbase": (["coinbase"], "coinbase.com"), "Binance": (["binance"], "binance.com"),
    "Twitch": (["twitch"], "twitch.tv"), "Amazon": (["amazon"], "amazon.com"), "MetaMask": (["metamask"], "metamask.io"),
}
STEAM_STORE = "steampowered.com"

EASY = {  # real and easy to recognize
    "discord.com": "The real Discord.", "store.steampowered.com": "The real Steam store.", "steamcommunity.com": "The real Steam community. Check every letter, copies of this one are everywhere.",
    "roblox.com": "The real Roblox.", "paypal.com": "The real PayPal.", "account.microsoft.com": "The real Microsoft. What counts is the part right before .com.",
    "icloud.com": "Apple's real iCloud.", "accounts.google.com": "Google's real sign-in page.", "facebook.com": "The real Facebook.", "instagram.com": "The real Instagram.",
    "netflix.com": "The real Netflix.", "twitch.tv": "The real Twitch. It ends in .tv.", "amazon.co.uk": "The real Amazon in the UK.", "coinbase.com": "The real Coinbase.",
    "tools.usps.com": "The real USPS. Its tracking page lives there.", "chase.com": "The real Chase bank.", "minecraft.net": "The real Minecraft. It ends in .net.",
    "store.epicgames.com": "The real Epic Games store.", "open.spotify.com": "The real Spotify.", "irs.gov": "The real IRS. Only US government sites can end in .gov.",
    "help.steampowered.com": "Steam's real support page.", "reddit.com": "The real Reddit.", "web.whatsapp.com": "The real WhatsApp for your computer.", "ebay.com": "The real eBay.",
    "secure.bankofamerica.com": "The real Bank of America. The name is right before .com.", "support.discord.com": "Discord's real help pages.", "x.com": "The real X, which used to be Twitter.",
    "login.live.com": "Microsoft's real sign-in page.", "tiktok.com": "The real TikTok.", "ups.com": "The real UPS.", "battle.net": "Blizzard's real site.", "venmo.com": "The real Venmo.",
}
HARD = {  # real, but looks wrong
    "discord.gift": "Real. It's Discord's own address for Nitro gifts.", "discord.gg": "Real. Discord's own invite links.", "s.team": "Real. Steam's own short address.",
    "aka.ms": "Real. Microsoft's own short links.", "login.microsoftonline.com": "Real. It's Microsoft's sign-in for work and school accounts.", "1drv.ms": "Real. OneDrive's own short links.",
    "teams.cloud.microsoft": "Real. Microsoft owns the whole ending .microsoft.", "g.co": "Real. Google's own short links.", "abc.xyz": "Real. It belongs to Alphabet, the company behind Google.",
    "youtu.be": "Real. YouTube's own short links.", "forms.gle": "Real. Google Forms' own short links. Anyone can make a form, though.", "fb.me": "Real. Facebook's own short links.",
    "facebookmail.com": "Real. Facebook sends its emails from this address.", "wa.me": "Real. WhatsApp's own links.", "ig.me": "Real. Instagram's own short links.", "m.me": "Real. Messenger's own links.",
    "a.co": "Real. Amazon's own short links.", "amzn.to": "Real. Amazon's own short links.", "apple.co": "Real. Apple's own short links.", "reportaproblem.apple.com": "Real. Apple's page for refunds.",
    "fast.com": "Real. It's Netflix's own speed test.", "netflix.shop": "Real. Netflix's own fan shop.", "t.co": "Real. X turns every link into one of these.", "lnkd.in": "Real. LinkedIn's own short links.",
    "paypal.me": "Real. PayPal's own payment links.", "paypalobjects.com": "Real. PayPal keeps its pictures there.", "spoti.fi": "Real. Spotify's own short links.", "id.me": "Real. The IRS and other US agencies use it for sign-in.",
    "login.gov": "Real. The US government's own sign-in.", "annualcreditreport.com": "Real. It's the official place for free US credit reports.", "haveibeenpwned.com": "Real. It tells you if your email was in a data leak.",
    "playvalorant.com": "Real. It's Riot's own page for Valorant.", "cash.app": "Real. Cash App's own address.", "shop.app": "Real. It belongs to Shopify.", "chatgpt.com": "Real. It belongs to OpenAI.",
    "win-rar.com": "Real. WinRAR's own site, with the dash.", "7-zip.org": "Real. 7-Zip's own site. The one without the dash is a fake.", "getpaint.net": "Real. Paint.NET's own site.",
    "videolan.org": "Real. That's where VLC comes from.", "informeddelivery.usps.com": "Real. USPS shows you photos of your mail there.", "logitechg.com": "Real. Logitech's site for gaming gear.",
    "w-mt.co": "Real. Walmart's own short links.", "we.tl": "Real. WeTransfer's own short links.", "pin.it": "Real. Pinterest's own short links.", "redd.it": "Real. Reddit's own short links.",
    "etsy.me": "Real. Etsy's own short links.", "ubi.com": "Real. It belongs to Ubisoft.", "donotcall.gov": "Real. The US list against sales calls. Only US government sites can end in .gov.",
    "ro.blox.com": "Real. Roblox's own share links.", "identitytheft.gov": "Real. The US government's help page for stolen identities.",
}
WORDS = set("""login signin verify verified verification secure secured security support account wallet refund billing update updates unlock recover recovery restore
reset password claim bonus promo giveaway giveaways gift gifts giftcard prize reward nitro help helps helpcenter auth confirm alert alerts service hub appeal legal codes promocodes free access""".split())

# (kind, from, what happened before, text, scam?, why)
MSG = [
    ("Text message", "+1 (814) 555-0142", "", "USPS: We couldn't deliver your package because the house number is missing. Update your address within 12 hours: usps.com-parcel….top", 1, "The site is the part right before the first slash, and that's not usps.com. USPS doesn't text you links you didn't ask for."),
    ("Text message", "Google", "You just tried to sign in on a new laptop.", "G-482913 is your Google verification code. Don't share your code with anyone.", 0, "You asked for it, and it tells you to keep it to yourself. It would only be a scam if someone else asks you for the code."),
    ("Text message", "Your bank", "", "Did you try to spend $214.50 at Best Buy today? Reply YES or NO.", 0, "Banks really do this. There's no link and no number to call, only yes or no."),
    ("Text message", "Your bank", "", "Did you send $850 with Zelle? If NOT, call our fraud team right now: (888) 555-0119", 1, "The number leads to the scammer, who then \"helps\" you send the money. Call the number on your card instead."),
    ("Discord message", "a friend", "", "omg I accidentally reported your Steam account, you'll get banned!! you need to add this Steam admin and explain", 1, "Nobody gets banned by accident, and real Steam staff never talk to you on Discord. Your friend's account is probably stolen."),
    ("Discord message", "a friend", "", "hey can you test my game? worked on it for months :) NovaQuest_Setup.zip", 1, "The \"game\" steals your passwords. Ask your friend in a call first. If it's really a scam, nobody picks up."),
    ("Discord message", "a friend", "You're talking in a voice channel right now.", "here's the clip from earlier, youtu.be/…", 0, "It's the person you're talking to, and youtu.be is YouTube's own short address."),
    ("Email", "Steam Support <noreply@steampowered.com>", "You just bought a game.", "Thank you for your purchase! Your receipt: 1 x Hades II. Questions? Visit Steam Support.", 0, "You just bought it, the sender fits, and it doesn't want anything from you."),
    ("Email", "Norton Billing <invoice8841@gmail.com>", "", "Your subscription was renewed for $399.99. Didn't order this? Call (808) 555-0177 within 24 hours to cancel.", 1, "There is no charge. They want you to call, and then they want into your computer. Also: Norton doesn't write from Gmail."),
    ("Text message", "Unknown number", "", "Hi Mom, my phone broke, this is my new number. Can you send me money for a new one? I'll pay you back tomorrow x", 1, "Call the old number. That's all it takes to find out."),
    ("Text message", "Mom (saved contact)", "", "Can you pick up milk on the way home? x", 0, "A normal message from a saved number. Not everything is a trap."),
    ("Pop-up in the browser", "a website", "", "Your computer has been locked! Call Microsoft Support now: +1 (855) 555-0160. Do not turn off your PC.", 1, "A website can't see whether you have a virus. Microsoft never puts a phone number in a warning. Close the tab."),
    ("Window on your PC", "Windows Security", "You just downloaded a file.", "Threats found. Microsoft Defender Antivirus found threats. Get details.", 0, "That's the real message from Windows. It has no phone number and opens the Windows Security app."),
    ("Website", "a check before a page", "", "Verify you are human: press Windows + R, then Ctrl + V, then Enter.", 1, "Those keys run a hidden command that installs a virus. A real check never asks you to press keys like that."),
    ("Website", "a check before a page", "", "Verify you are human: tick this box.", 0, "A box to tick or pictures to pick is normal. It only turns bad when it wants you to press keys, install something or allow notifications."),
    ("Email", "PayPal <service@paypal.com>", "You just paid for shoes.", "You sent a payment of $64.00 to SneakerBarn. Transaction ID: 4XK…", 0, "You know the payment and the sender fits. If you're ever unsure, type paypal.com yourself and look there."),
    ("Email", "PayPal <service@paypal.com>", "You haven't bought anything.", "SneakerBarn sent you an invoice for $899. Note from seller: Not you? Call us at (805) 555-0133.", 1, "It really comes through PayPal, but anyone can send an invoice. The phone number belongs to the scammer. Just don't pay it."),
    ("Text message", "E-ZPass Final Notice", "", "You have an unpaid toll of $6.99. Pay today to avoid a $50 late fee: ezpass….vip/pay", 1, "Small amount, big hurry, strange address. Look up your toll company yourself if you're unsure."),
    ("Text message", "Recruiter Emma", "", "Hi! We saw your resume. Work from home, 1 hour a day, $300 daily. Just like videos. Reply \"Interested\" on WhatsApp.", 1, "Nobody pays that much for likes. Later they ask you to pay money in first."),
    ("Email", "HR <careers@company-you-applied-to.com>", "You applied there last week.", "Thanks for your application. Are you free for a 30-minute video call on Tuesday at 2 PM?", 0, "You applied, they answer, and nobody asks for money or your bank details."),
    ("Text message", "Unknown number", "", "Hey Jessica, are we still on for golf on Saturday?", 1, "The \"wrong number\" is how it starts. They become friends with you, then show you a great way to invest. Don't answer."),
    ("Text message", "Dentist", "You have an appointment this week.", "Reminder: your appointment is on Thursday at 9:30 AM. Reply C to confirm.", 0, "You know the appointment, and it only wants a C."),
    ("Discord message", "Discord Nitro Bot", "", "🎁 You got 3 months of Nitro for free! Claim it before it expires: dlscord….com/gift", 1, "Look at the address: an L where the i should be. Real gifts open inside Discord."),
    ("Discord message", "a stranger", "", "Your profile is perfect for my art! I'll pay you $500 to draw you. Just send me your email and PayPal", 1, "First comes a fake payment email, then you're asked to \"send back\" money that never arrived."),
    ("Email", "Microsoft account team <account-security-noreply@accountprotection.microsoft.com>", "You just signed in on a new PC.", "New app(s) connected to your Microsoft account. Was this you?", 0, "That long address really belongs to Microsoft: it ends in microsoft.com. And you just signed in."),
    ("Email", "Microsoft Account <security@micros0ft-alerts.…>", "", "Unusual sign-in from Russia. Your account will be closed in 24 hours. Keep my password", 1, "A zero instead of an o, and a countdown. Type account.microsoft.com yourself and look there."),
    ("Phone call", "\"Your bank\"", "", "\"We stopped a fraud on your account. To cancel it, read me the code we just texted you.\"", 1, "The code is for the scammer: with it, they get into your account. Hang up and call the number on your card."),
    ("Phone call", "a shop you ordered from", "You ordered a sofa.", "\"The sofa arrives on Friday between 9 and 12. Does that work for you?\"", 0, "You ordered it, and they only want to know if you're at home."),
    ("Text message", "Amazon", "You're waiting for a package.", "Delivered: your package was left near the front door.", 0, "It tells you something and wants nothing. You can check it in the app."),
    ("Text message", "Amazon Security", "", "Your iPhone 17 order ($1,299) was placed. Not you? Talk to us: (833) 555-0184", 1, "Look in the Amazon app: there is no such order. The number belongs to the scammer."),
    ("Email", "a library", "You borrowed a book.", "Your book \"Dune\" is due on Monday. You can renew it in your library account.", 0, "You borrowed it, and there's no hurry and no threat."),
    ("Instagram message", "a friend", "", "Help me win! Can you send me the code you just got? I need one more vote 🙏", 1, "The code isn't a vote. It's the key to your account. Your friend's account was stolen the same way."),
    ("Instagram message", "Instagram Support", "", "Your post violates copyright. Your account will be deleted in 24 hours. Appeal here: instagram-appeal….help", 1, "Instagram doesn't send you messages like this. Real warnings are in the app, under Account Status."),
    ("Email", "Discord <noreply@discord.com>", "You just signed in on your new phone.", "Hey, someone signed in from a new place. If it was you, you can go ahead and approve it.", 0, "You just did that, and discord.com is right. If it wasn't you, don't approve it."),
    ("Text message", "Unknown number", "", "Is your couch still for sale? I'll send you a code to make sure you're real. What does it say?", 1, "With that code they open a phone number in your name, or get into your account. Never pass on a code."),
    ("Text message", "Unknown number", "You're selling a couch online.", "Hi, is the couch still for sale? Could I come and look at it tomorrow?", 0, "That's how a normal buyer writes. Meet them, and take cash or wait until the money is really there."),
    ("Email", "a stranger", "", "I recorded you with your webcam. Your password is sunshine82. Send $1,500 in Bitcoin or everyone gets the video.", 1, "There is no video. The password comes from an old leak. Change it everywhere, and delete the mail."),
    ("Email", "Google <no-reply@accounts.google.com>", "You just asked for a new password.", "We got a request to reset your password. If you didn't ask for this, ignore this email.", 0, "You asked for it. And if you hadn't, it says you can ignore it. Scams never let you do nothing."),
    ("Text message", "IRS", "", "You are eligible for a $1,400 tax refund. Claim it today: irs.gov-refund….com", 1, "That address isn't irs.gov, it only starts like it. The IRS writes letters first."),
    ("Email", "Booking a hotel", "You booked a hotel for next week.", "Your card was declined. Enter it again within 6 hours or we'll cancel your room: booking-guest….info", 1, "Scammers get into hotel accounts and write to real guests. Open the booking app yourself and look there."),
    ("Email", "an airline", "You have a flight today.", "Gate change: your flight to Denver now leaves from gate B14. Same time.", 0, "You're flying today, and you can check it on the board."),
    ("YouTube video", "\"Elon Musk live\"", "", "Send 0.1 Bitcoin to this address and get 0.2 back. Only for the next hour!", 1, "Nobody doubles your money. The video is old or made by AI, on a stolen channel."),
    ("YouTube video", "a big channel", "", "This video is sponsored by a password manager. The link is in the description.", 0, "An ad, but an honest one. Check the address anyway before you install something."),
    ("YouTube video", "a small channel", "", "FREE Photoshop 2027! Turn off your antivirus first, then open the setup. Password: 1234", 1, "\"Turn off your antivirus\" tells you what's in it. The password keeps scanners from looking inside."),
    ("Roblox chat", "a player", "", "Free Robux! Go to this site and paste the code from your browser", 1, "The \"code\" is your login cookie. With it, they're in your account without a password."),
    ("Steam message", "a stranger", "", "Hi, please vote for my team in this tournament, it takes 10 seconds: steam-vote….com", 1, "The page shows a fake Steam login. Real votes never need your Steam password."),
    ("Steam message", "a friend", "You play together every Friday.", "can't make it at 8, 9 ok?", 0, "Just a friend. No link, no hurry, no money."),
    ("Email", "your electricity company", "", "Planned work: no power on Wednesday from 1 to 3 PM in your street. You don't need to do anything.", 0, "\"You don't need to do anything\" is something a scam never says."),
    ("Phone call", "\"The power company\"", "", "\"Your power goes off in 30 minutes unless you pay with gift cards.\"", 1, "No real company takes gift cards. Hang up."),
    ("Text message", "Apple", "You tapped \"Forgot password\" on your iPhone.", "Your Apple Account code is 501 448. Don't share it.", 0, "You asked for it just now. Don't read it to anyone who calls."),
    ("Text message", "Apple Support", "You lost your iPhone last week.", "Your iPhone 16 was found! See where it is: icloud.com-find….live", 1, "The thieves want your Apple password to unlock the phone. Look on icloud.com/find, typed by yourself."),
    ("Email", "your boss's name <ceo.office77@gmail.com>", "", "Are you at your desk? I'm in a meeting. Buy 5 gift cards for clients and send me the codes. Keep it quiet.", 1, "Gift cards, secrecy and a private address. Call your boss on the number you know."),
    ("Email", "a colleague", "You work on the same report.", "I changed page 3, can you look at it in our shared folder before lunch?", 0, "No strange link, no login. You find the folder on your own."),
    ("Website", "a video page", "", "Click Allow to keep watching.", 1, "\"Allow\" turns on notifications, and then you get fake virus warnings all day. Videos don't need it."),
    ("Website", "a download page", "", "Your browser is out of date. Update now to continue.", 1, "Browsers update themselves. An update from a web page is always a fake."),
    ("Window on your PC", "Windows Update", "", "Updates are ready. Restart now or pick a time.", 0, "That's the real one. It comes from Windows itself, not from a web page."),
    ("Letter with a QR code", "on a parking meter", "", "Scan to pay for parking: quick-park….info", 1, "Scammers stick their own codes over the real ones. Use the city's app, or type the address from the sign."),
    ("QR code", "on a restaurant table", "", "Scan for our menu.", 0, "A menu is fine. It's only wrong if it wants a login, an app or your card."),
    ("Text message", "Unknown number", "", "FINAL NOTICE from the DMV: your license will be suspended tomorrow. Pay your ticket: dmv….gov-violation.cfd", 1, "\"gov\" stands in the middle, not at the end. A real office doesn't threaten you by text."),
    ("WhatsApp message", "a stranger", "", "I'm a crypto teacher. My students make 30% a week. Want to join our free group?", 1, "Everybody else in the group belongs to them. The profits on the screen aren't real."),
    ("WhatsApp message", "WhatsApp", "You're setting up your new phone.", "Your WhatsApp code: 771-204. Don't share this code.", 0, "You're setting up your phone, so you asked for it."),
    ("Email", "Netflix <info@account.netflix.com>", "You changed your plan today.", "Your plan is now Standard. The new price starts with your next bill.", 0, "You did that yourself, and the address ends in netflix.com."),
    ("Email", "Netflix <billing@netflx-payments.…>", "", "We couldn't charge your card. Update it in the next 48 hours or lose your account.", 1, "\"netflx\" is missing an i. Open Netflix yourself. If there's a problem, you'll see it there."),
    ("App store", "a new app", "", "\"PDF Reader\" wants to control your whole screen and read all your messages.", 1, "A PDF reader needs neither. Apps that want \"Accessibility\" for no reason often steal bank logins."),
    ("App store", "a maps app", "", "\"Maps\" wants to use your location while you use the app.", 0, "A map needs to know where you are. \"While using the app\" is the right choice."),
    ("Email", "a friend", "", "I'm stuck abroad and lost my wallet. Can you send $600 by Western Union? Please don't call, my phone is gone too", 1, "\"Don't call\" is the giveaway. Ask someone who knows them, or ask something only they know."),
    ("Email", "a newsletter you read", "You signed up for it.", "This week: 5 quick dinners. Don't want these emails? Unsubscribe here.", 0, "You signed up for it. The unsubscribe link of a real newsletter is safe to use."),
    ("Phone call", "\"Microsoft\"", "", "\"Your computer is sending us errors. Please install AnyDesk so I can fix it.\"", 1, "Microsoft never calls you. With AnyDesk, they control your PC."),
    ("Text message", "a pharmacy", "You ordered medicine there.", "Your prescription is ready for pickup until Friday.", 0, "You know about it, and it doesn't ask for anything."),
    ("Online shop", "an ad on Instagram", "", "Store closing forever! Everything 90% off. Real leather bags $19. No returns.", 1, "The \"closing sale\" never ends. You get junk or nothing. Search for the shop's name and \"scam\" first."),
    ("Email", "a shop you know", "You left something in your cart.", "You forgot something! Your sneakers are still in your cart.", 0, "Annoying, but honest. You really left them there."),
]
BAD_FILES = ["holiday.jpg.exe", "invoice.pdf.js", "report.docx.lnk", "video.mp4.scr", "song.mp3.bat", "scan.pdf.vbs", "photo.png.cmd", "tickets.pdf.hta", "resume.pdf.msi", "homework.docx.exe", "map.pdf.ps1", "trailer.mkv.lnk",
             "cheats.txt.bat", "menu.pdf.scr", "passport.jpg.js", "bill_2027.pdf.exe", "wedding.png.scr", "notes.txt.vbs", "recipe.pdf.lnk"]
GOOD_FILES = ["holiday.jpg", "invoice.pdf", "report.docx", "video.mp4", "song.mp3", "scan.pdf", "photo.final.png", "tickets.pdf", "resume_2027.pdf", "homework.docx", "map.v2.pdf", "trailer.mkv", "budget.xlsx", "cat.gif",
              "menu.pdf", "my.trip.to.rome.jpg", "bill.01.2027.pdf", "wedding.png", "notes.txt", "recipe.pdf", "slides.pptx", "podcast.m4a", "IMG_2041.heic", "book.epub", "meeting.ics"]
ENDS = {"exe": "a program", "js": "a script", "lnk": "a shortcut that can start anything", "scr": "a program (a screen saver)", "bat": "a list of commands", "vbs": "a script", "cmd": "a list of commands", "hta": "a program", "msi": "an installer", "ps1": "a script"}


def explain(fake: str, brand: str):
    """(ranges of letters that give it away, why), or None if it can't be told in one line."""
    tokens, real = BRANDS[brand]
    name = fake.split(".")[0]
    if "steamp" in name:
        real = STEAM_STORE
    if "cloud" in name and brand == "Apple":
        real = "icloud.com"
    for tok in tokens:
        if tok in name:
            at = name.index(tok)
            left = [w for w in re.findall(r"[a-z0-9]+", name[:at] + "-" + name[at + len(tok):]) if w]
            words = [w for w in left if w in WORDS]
            if words and len("".join(left)) == len("".join(words)):
                marks = [[m.start(), m.end()] for w in dict.fromkeys(words) for m in [re.search(w, name[:at] + "#" * len(tok) + name[at + len(tok):])] if m]
                return marks, f"Fake. The real one is {real}. An extra word like \"{words[0]}\" means it belongs to somebody else."
            return None
    best = None
    for tok in tokens:                                      # a misspelled name, perhaps with an extra word around it
        for n in range(len(tok) - 1, len(tok) + 3):
            for i in range(0, len(name) - n + 1):
                r = difflib.SequenceMatcher(None, tok, name[i:i + n]).ratio()
                if r > 0.8 and (best is None or r > best[0] or (r == best[0] and n > best[3] - best[2])):
                    best = (r, tok, i, i + n)
    if not best:
        return None
    _, tok, a, b = best
    part = name[a:b]
    rest = [w for w in re.findall(r"[a-z0-9]+", name[:a] + "-" + name[b:]) if w]
    if any(w not in WORDS for w in rest):
        return None
    if tok == "steam" or len(tok) < 5:
        return None
    for x, y, why in (("rn", "m", "Look closely: r and n, dressed up as an m."), ("vv", "w", "Look closely: two v's, dressed up as a w."), ("0", "o", "That's a zero, not an o."), ("1", "i", "That's a one, not an i."),
                      ("1", "l", "That's a one, not an l."), ("l", "i", "That's an l, not an i."), ("i", "l", "That's an i, not an l.")):
        for m in re.finditer(x, part):
            if part[:m.start()] + y + part[m.end():] == tok:
                return [[a + m.start(), a + m.end()]], f"Fake. {why} The real one is {real}."
    ops = [o for o in difflib.SequenceMatcher(None, tok, part).get_opcodes() if o[0] != "equal"]
    marks = [[a + o[3], a + max(o[4], o[3] + 1)] for o in ops if a + o[3] < len(name)]
    if len(ops) == 1 and ops[0][0] == "insert" and len(part) == len(tok) + 1:
        why = "There's a letter too many."
    elif len(ops) == 1 and ops[0][0] == "delete" and len(part) == len(tok) - 1:
        why = f"The letter {tok[ops[0][1]]} is missing."
    elif len(ops) == 1 and ops[0][0] == "replace" and len(part) == len(tok):
        why = "One letter is wrong."
    elif sorted(part) == sorted(tok):
        why = "Two letters have changed places."
    else:
        why = "It's spelled wrong."
    return marks, f"Fake. {why} The real one is {real}."


def pools(root: Path):
    seen = json.loads((root / "fake-sites/seen.json").read_text(encoding="utf-8"))
    words, typos = [], []
    for brand, sites in sorted(seen.items()):
        if brand not in BRANDS:
            continue
        for d in sorted(sites):
            x = explain(d, brand)
            if x and len(d) <= 34:
                (typos if "extra word" not in x[1] else words).append((d, brand, x[0], x[1]))
    return words, typos


def day(n: int, words, typos, used: dict) -> list[dict]:
    rnd = random.Random(f"scamdle-{n}")

    def take(kind, items, key=lambda x: x):
        """The one that was used longest ago, with a little luck."""
        last = used.setdefault(kind, {})
        rest = sorted(items, key=lambda x: (last.get(str(key(x)), -999), rnd.random()))
        x = rnd.choice(rest[:max(1, len(rest) // 6)])
        last[str(key(x))] = n
        return x

    truth = [0, 1, rnd.randrange(2)] if n % 2 == 0 else [0, 0, 1, 1]        # every day has both, in a random order
    rnd.shuffle(truth)

    def address(hard: bool):
        if truth.pop():
            s, why = take("hard" if hard else "easy", sorted((HARD if hard else EASY).items()), lambda x: x[0])
            return {"t": "addr", "s": s, "a": 1, "m": [], "w": why}
        s, _, m, why = take("fake", typos if hard else words, lambda x: x[0])
        return {"t": "addr", "s": s, "a": 0, "m": m, "w": why}

    def message():
        want = not truth.pop()
        k, f, c, x, scam, why = take("msg", [m for m in MSG if bool(m[4]) == want], lambda m: m[3][:40])
        return {"t": "msg", "k": k, "f": f, "c": c, "x": x, "a": 0 if scam else 1, "w": why}

    def pick():
        by = {}
        for d, b, m, why in typos:
            real = STEAM_STORE if "steamp" in d else BRANDS[b][1]
            by.setdefault((b, real), []).append((d, m, why))
        ok = sorted(k for k, v in by.items() if len(v) >= 3)
        b, real = take("brand", ok)
        three = []
        while len(three) < 3:
            x = take("fake", [f for f in by[(b, real)] if f not in three], lambda f: f[0])
            three.append(x)
        o = [real] + [x[0] for x in three]
        rnd.shuffle(o)
        marks = {x[0]: x[1] for x in three}
        return {"t": "pick", "b": b, "o": o, "a": o.index(real), "m": [marks.get(x, []) for x in o], "w": f"{real} is the real one. The others are known fakes."}

    def files():
        bad = take("file", BAD_FILES)
        o = [bad] + rnd.sample([g for g in GOOD_FILES if g.split(".")[0] != bad.split(".")[0]], 3)
        rnd.shuffle(o)
        end = bad.rsplit(".", 1)[1]
        return {"t": "file", "o": o, "a": o.index(bad), "w": f"Only the last part counts: .{end} is {ENDS[end]}. Windows hides it by default, so it looks like {bad.rsplit('.', 1)[0]}."}

    return [address(False), message(), pick(), files() if n % 2 == 0 else message(), address(True)]


def refill(root: Path, today: dt.date) -> bool:
    """True if scamdle/days.js changed."""
    f = root / "scamdle/days.js"
    f.parent.mkdir(exist_ok=True)
    old = f.read_text(encoding="utf-8") if f.exists() else ""
    data = json.loads(old[old.index("{"):old.rindex("}") + 1]) if old else {"days": {}, "used": {}}
    words, typos = pools(root)
    now = (today - START).days + 1
    days, used = {int(k): v for k, v in data["days"].items()}, data["used"]
    for n in range(max([now, 1] if not days else [max(days) + 1]), now + AHEAD + 1):
        days[n] = day(n, words, typos, used)
    days = {n: v for n, v in sorted(days.items()) if n >= now - BEHIND}
    new = "window.SCAMDLE=" + json.dumps({"start": START.isoformat(), "days": days, "used": used}, ensure_ascii=False, separators=(",", ":")) + ";\n"
    if new == old:
        return False
    f.write_text(new, encoding="utf-8", newline="\n")
    return True


if __name__ == "__main__":
    import sys
    base = Path(__file__).resolve().parent.parent
    print("changed" if refill(base, dt.date.today()) else "nothing to do")
    if "--show" in sys.argv:
        w, t = pools(base)
        print(len(w), "fakes with an extra word,", len(t), "misspelled,", len(MSG), "messages, scams:", sum(m[4] for m in MSG))
        for x in w[::9] + t[::5]:
            s, m = x[0], x[2]
            out = "".join(("[" if any(a == i for a, _ in m) else "") + c + ("]" if any(b == i + 1 for _, b in m) else "") for i, c in enumerate(s))
            print(f"  {out:45} {x[3]}")
