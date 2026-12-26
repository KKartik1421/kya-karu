<div align="center">

<img src="docs/images/home.webp" alt="KYA KARU home page with Sheru the lion" width="860">

# KYA KARU?

### College में हूँ, अब क्या करूँ?

**A free helper for students living away from home.**
Should I go to class today? How many bunks are left? When do I book the train home?
Ask **Bunty** 🐓. He has already done the maths.

`Phase 1: Attendance & classes` · `Windows` · `Works offline` · `No account needed`

[**Get it**](#-get-it-on-your-laptop) · [**What Bunty does**](#-what-bunty-does) · [**This version vs the website**](#-this-version-and-the-website) · [**Coming next**](#-coming-next) · [**Privacy**](#-your-data)

</div>

---

## 🤔 What is this?

Not a calendar, and not some giant AI product. KYA KARU is a small squad of animal guides, one for each hostel problem. The first one, Bunty, is ready. He learns your timetable, your holidays and the attendance you want to keep, then tells you which classes you must attend and which you can skip.

Every percentage is worked out by plain code, never guessed by an AI.

## 🚀 Get it on your laptop

You need Windows 10 or 11, and internet for the first start.

1. **Install [Node.js](https://nodejs.org/en/download)** (free, version 22 or newer). Keep pressing Next.
2. On this page, press the green **Code** button, then **Download ZIP**.
3. Right-click the ZIP and choose **Extract All**.
4. Open the folder and double-click **`Start KYA KARU`**.

The first start takes a few minutes while it downloads its parts. After that it opens in seconds, even without internet. Keep the black window open while you use the app, and close it to stop.

<details>
<summary><b>Something not working?</b></summary>

- **"Windows protected your PC":** Windows shows this for files it doesn't know. Press **More info → Run anyway** if you downloaded KYA KARU from this page.
- **It asks for Node.js:** install it, then double-click the file again.
- **The first start stopped:** check your internet and double-click again. It carries on from there.
- **The page didn't open:** go to `http://localhost:3002` in your browser.
- **Getting a new version:** download the ZIP again and start it from the new folder. Your plan is saved in your browser, so it is still there. Use the same browser each time.
- **On a phone?** This version runs on computers only.

</details>

## 🐓 What Bunty does

<table>
<tr>
<td width="50%"><img src="docs/images/today.webp" alt="Today: attendance percentage, safe bunks and the week"></td>
<td width="50%"><img src="docs/images/graph.webp" alt="Semester graph and attendance sheet"></td>
</tr>
<tr>
<td align="center"><b>Today:</b> your %, your safe bunks, your classes</td>
<td align="center"><b>Your journey:</b> graphs and an attendance sheet</td>
</tr>
<tr>
<td><img src="docs/images/leave.webp" alt="Leave analysis"></td>
<td><img src="docs/images/chat.webp" alt="Talking to Bunty"></td>
</tr>
<tr>
<td align="center"><b>Leave analysis:</b> is this trip safe?</td>
<td align="center"><b>Ask Bunty:</b> Hindi, English or Hinglish</td>
</tr>
</table>

| | |
|---|---|
| 🎯 **Go or skip** | Every class gets a call: must go, go, your call, or can skip. Plans for today, the week, the month and the whole semester |
| 🧮 **Safe bunks** | Exact numbers overall and per subject, against the target *you* choose |
| 📸 **Timetable from a photo** | Or from PDF, Excel, Word or CSV. You check it before anything is saved |
| 📅 **Holidays & exams** | Indian holidays of every religion, local holidays, semester breaks, mid-sems, end-sems and labs |
| 🧳 **Trips home** | Checks each trip against your target, suggests safer dates, and says when to book tickets |
| 🎓 **Real college life** | Sir on leave, swapped classes, syllabus finished early, attendance given for a seminar, lenient profs |
| 🚀 **Starting late?** | A comeback plan with the exact date you are safe again. Or chill mode, with no numbers at all |
| 🎙️ **Just say it** | "Aaj sir nahi aaye" and it's marked, with Undo |
| 📈 **Graphs & reports** | You vs Bunty's plan, a register-style sheet, and a locked report for every semester |
| ✈️ **Bunty on Telegram** | Your plan at the time you pick, and marking in 3 taps, even with your laptop off |
| 🔒 **App lock** | A PIN or password, so room-mates can't peek |
| 💾 **Backup** | Save your plan as a file and bring it back any time |

## 🌐 This version and the website

This is the **Windows version**. It is made for downloading and running on your own laptop. A website will come once four or five of the guides are ready, and it will be a separate version. **Bunty does the same job in both.** What changes is what's around him:

| | 💻 This Windows version | 🌐 The website (later) |
|---|---|---|
| **How you open it** | Download, then double-click | Open a link |
| **Phones** | No, laptops only | Yes |
| **Getting in** | Your own PIN or password. No email, no account | An account with your email |
| **Where your plan lives** | Only in your browser, on this laptop | With your account, so it follows you to any device (planned) |
| **Without internet** | Yes, after the first start | Yes, for screens you have opened before |
| **Reminders** | In the app while it's open, and on Telegram | The same, plus browser reminders |
| **Bunty in your browser (extension)** | No | Yes |

Why two? A website has a server behind it that can send login emails and keep accounts. A download has only your laptop. So here an app lock does the job of a login, and your data never needs an account at all.

## 🔮 Coming next

Each guide joins the same app when it's ready. Plans can change.

| Guide | Looks after | What's planned |
|---|---|---|
| 🐿️ **Gilli** · next | Money | Monthly budget, splitting bills with room-mates, "will my money last?", fee and scholarship reminders |
| 🐘 **Gajju** | Help me study | Notes and PYQs, study hours planned back from your exams, focus mode, assignment reminders |
| 🦅 **Cheeku** | Future & opportunities | Internships, jobs, hackathons, GATE/CAT/GRE/UPSC plans, skills, a résumé that updates itself |
| 🐈 **Mausi** | Food | Making mess food balanced, kettle recipes, good cheap food near campus |
| 🐢 **Kachhu** | Wellbeing | Mood check-ins, help with homesickness, real counsellors and helplines when it matters |

🦁 **Sheru** leads the squad and sends you to the right guide.

## 🔐 Your data

- **Your plan stays in your browser on your laptop.** There is no account and no tracking.
- **Photos are read on your laptop** by [Tesseract](https://github.com/naptha/tesseract.js), a free text reader. They are not uploaded.
- **Telegram is optional.** If you connect it, Bunty's online bot keeps your next 7 days of classes, your overall %, your trips and your Telegram first name, so it can message you. Disconnect any time.
- **AI is optional.** For odd questions or a very messy photo you can add your own AI key. What you ask or upload then goes to that AI company.
- **The mic** uses your browser's own speech service, which may need internet.
- **The app lock keeps room-mates out.** It doesn't scramble your data, so don't treat it as bank-level security.
- **Clearing your browser's data deletes your plan.** Save a backup from the **Me** page now and then.

## 📜 Licence

Free to download and use for yourself. Please don't change it, re-share it or sell it: send friends to this page instead. The exact terms are in [LICENSE.md](LICENSE.md).

## 🛠️ For developers

Next.js, React and TypeScript in a pnpm workspace. All attendance maths lives in `packages/core`, with tests.

```sh
corepack enable
pnpm install
pnpm dev        # full app, http://localhost:3000
pnpm download   # this Windows version, http://localhost:3002
pnpm check      # types and tests
```

Every decision and build step is written down: [vision](docs/01-vision.md) · [tech stack](docs/03-tech-stack.md) · [workflows](docs/05-workflows.md) · [decisions](docs/decisions/README.md) · [how Bunty works](docs/agents/bunty.md) · [build log](docs/build-log.md)

---

<div align="center">

Made for every hosteler who has ever asked **"aaj jaun ya nahi?"** 🐓

</div>
