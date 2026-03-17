# 🤖 Birrearnbot - Telegram Referral Bot

A Telegram bot for referral earnings with Supabase database.

## 🚀 Deploy to Railway (Free Tier)

### Step 1: Create Supabase Database

1. Go to [supabase.com](https://supabase.com) and create a free project
2. Go to **SQL Editor** and run this SQL to create tables:

```sql
-- Users table
CREATE TABLE users (
    id BIGINT PRIMARY KEY,
    username TEXT,
    first_name TEXT,
    referral_code TEXT UNIQUE NOT NULL,
    balance DECIMAL(10,2) DEFAULT 0,
    referrals_count INTEGER DEFAULT 0,
    total_earned DECIMAL(10,2) DEFAULT 0,
    binance_id TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Withdrawals table
CREATE TABLE withdrawals (
    id SERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id),
    amount DECIMAL(10,2) NOT NULL,
    status TEXT DEFAULT 'pending',
    binance_id TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for referral codes
CREATE INDEX idx_referral_code ON users(referral_code);
```

3. Get your **SUPABASE_URL** and **SUPABASE_ANON_KEY** from Project Settings > API

### Step 2: Create Telegram Bot

1. Open Telegram and message [@BotFather](https://t.me/BotFather)
2. Send `/newbot` and follow instructions
3. Copy your **TELEGRAM_TOKEN**

### Step 3: Deploy to Railway

1. Go to [railway.app](https://railway.app) and sign in with GitHub
2. Click **"New Project"** → **"Deploy from GitHub repo"**
3. Select this repository
4. Go to **Variables** tab and add:

| Variable | Value |
|----------|-------|
| `TELEGRAM_TOKEN` | Your bot token from BotFather |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_ANON_KEY` | Your Supabase anon key |
| `BOT_USERNAME` | Your bot username (without @) |
| `PER_REFERRAL` | 0.37 (or your amount) |
| `MIN_WITHDRAWAL` | 4.5 (or your minimum) |

5. Railway will auto-deploy! 🎉

## 📁 Project Structure

```
birrearnbot/
├── index.js          # Main bot code
├── package.json      # Dependencies
├── railway.json      # Railway config
├── Procfile          # Process file
├── .env.example      # Example environment vars
└── README.md         # This file
```

## ⚙️ Bot Commands

- `/start` - Start the bot & get referral link
- `/start REFCODE` - Join via referral
- `/binance YOUR_ID` - Set withdrawal address
- `/help` - Show help

## 💰 Features

- ✅ Referral system with unique codes
- ✅ Balance tracking
- ✅ Withdrawal requests
- ✅ Binance ID storage
- ✅ Statistics dashboard

## 🔧 Local Development

```bash
# Clone the repo
git clone <your-repo-url>
cd birrearnbot

# Install dependencies
npm install

# Copy env example
cp .env.example .env

# Edit .env with your credentials
nano .env

# Run
npm start
```

## 📝 License

MIT License
