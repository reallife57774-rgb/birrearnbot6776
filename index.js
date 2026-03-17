const express = require('express');
const TelegramBot = require('node-telegram-bot-api');
const { createClient } = require('@supabase/supabase-js');

// Environment Variables (Set these in Railway)
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;

// Bot Configuration
const PER_REFERRAL = parseFloat(process.env.PER_REFERRAL) || 0.37;
const MIN_WITHDRAWAL = parseFloat(process.env.MIN_WITHDRAWAL) || 4.5;
const WITHDRAWAL_METHOD = process.env.WITHDRAWAL_METHOD || 'USDT BEP20';
const BOT_USERNAME = process.env.BOT_USERNAME || 'Birrearnbot';

// Validate required environment variables
if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !TELEGRAM_TOKEN) {
    console.error('Missing required environment variables!');
    console.error('Required: SUPABASE_URL, SUPABASE_ANON_KEY, TELEGRAM_TOKEN');
    process.exit(1);
}

const app = express();
app.use(express.json());

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const bot = new TelegramBot(TELEGRAM_TOKEN, { polling: true });

function generateReferralCode() {
    return 'BIR' + Math.random().toString(36).substring(2, 8).toUpperCase();
}

function getMainKeyboard() {
    return {
        inline_keyboard: [
            [{ text: '👥 My Referrals', callback_data: 'referrals' }],
            [{ text: '💰 Balance', callback_data: 'balance' }],
            [{ text: '💳 Withdraw', callback_data: 'withdraw' }],
            [{ text: '⚙️ Settings', callback_data: 'settings' }],
            [{ text: '📊 Statistics', callback_data: 'stats' }],
        ],
    };
}

async function getOrCreateUser(userId, username, firstName) {
    try {
        const { data: existing, error: selectError } = await supabase
            .from('users')
            .select('*')
            .eq('id', userId)
            .single();
        
        if (existing) return existing;

        const { data: newUser, error: insertError } = await supabase
            .from('users')
            .insert({
                id: userId,
                username: username || 'user_' + userId,
                first_name: firstName || 'Telegram User',
                referral_code: generateReferralCode(),
                balance: 0,
                referrals_count: 0,
                total_earned: 0,
            })
            .select()
            .single();

        if (insertError) {
            console.error('Error creating user:', insertError);
            return null;
        }

        return newUser;
    } catch (error) {
        console.error('getOrCreateUser error:', error);
        return null;
    }
}

async function updateBalance(userId, balance, referralsCount, totalEarned) {
    try {
        await supabase
            .from('users')
            .update({
                balance,
                referrals_count: referralsCount,
                total_earned: totalEarned
            })
            .eq('id', userId);
    } catch (error) {
        console.error('updateBalance error:', error);
    }
}

// /start command with optional referral code
bot.onText(/\/start(.*)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const username = msg.from.username;
    const firstName = msg.from.first_name;
    const referralCode = match[1] ? match[1].trim() : null;

    try {
        // Check if user already exists
        const { data: existingUser } = await supabase
            .from('users')
            .select('*')
            .eq('id', userId)
            .single();

        // Process referral only for NEW users
        if (!existingUser && referralCode) {
            const { data: referrer } = await supabase
                .from('users')
                .select('*')
                .eq('referral_code', referralCode)
                .single();

            if (referrer && referrer.id !== userId) {
                await updateBalance(
                    referrer.id,
                    referrer.balance + PER_REFERRAL,
                    referrer.referrals_count + 1,
                    referrer.total_earned + PER_REFERRAL
                );
                try {
                    await bot.sendMessage(
                        referrer.id,
                        `🎉 New referral! You earned $${PER_REFERRAL}!`
                    );
                } catch (e) {
                    console.log('Could not notify referrer:', e.message);
                }
            }
        }

        const user = await getOrCreateUser(userId, username, firstName);
        
        if (!user) {
            bot.sendMessage(chatId, '❌ Error creating account. Please try again.');
            return;
        }

        const welcomeText = `🎉 <b>Welcome to ${BOT_USERNAME}!</b>

💰 Earn <b>$${PER_REFERRAL}</b> per referral!

📊 <b>Your Stats:</b>
• Balance: <b>$${user.balance.toFixed(2)}</b>
• Referrals: <b>${user.referrals_count}</b>
• Total Earned: <b>$${user.total_earned.toFixed(2)}</b>

🔗 <b>Your Referral Link:</b>
<code>t.me/${BOT_USERNAME}?start=${user.referral_code}</code>

Share this link to earn!`;

        bot.sendMessage(chatId, welcomeText, {
            parse_mode: 'HTML',
            reply_markup: getMainKeyboard()
        });
    } catch (error) {
        console.error('Start command error:', error);
        bot.sendMessage(chatId, '❌ An error occurred. Please try again.');
    }
});

// /binance command to set Binance ID
bot.onText(/\/binance (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const binanceId = match[1].trim();

    try {
        await supabase
            .from('users')
            .update({ binance_id: binanceId })
            .eq('id', userId);

        bot.sendMessage(
            chatId,
            `✅ <b>Binance ID saved!</b>\n\n📝 Your ID: <code>${binanceId}</code>\n💳 Withdrawal Method: ${WITHDRAWAL_METHOD}\n\nYou can now withdraw your earnings!`,
            { parse_mode: 'HTML', reply_markup: getMainKeyboard() }
        );
    } catch (error) {
        console.error('Binance command error:', error);
        bot.sendMessage(chatId, '❌ Error saving Binance ID. Please try again.');
    }
});

// /help command
bot.onText(/\/help/, async (msg) => {
    const chatId = msg.chat.id;
    const helpText = `📖 <b>How to use ${BOT_USERNAME}:</b>

1️⃣ Share your referral link with friends
2️⃣ Earn <b>$${PER_REFERRAL}</b> for each friend who joins
3️⃣ Set your Binance ID: <code>/binance YOUR_ID</code>
4️⃣ Withdraw when you reach <b>$${MIN_WITHDRAWAL}</b>

<b>Commands:</b>
/start - Start the bot
/binance ID - Set withdrawal address
/help - Show this help

💳 Withdrawal Method: ${WITHDRAWAL_METHOD}`;

    bot.sendMessage(chatId, helpText, {
        parse_mode: 'HTML',
        reply_markup: getMainKeyboard()
    });
});

// Callback query handler for inline buttons
bot.on('callback_query', async (callbackQuery) => {
    const userId = callbackQuery.from.id;
    const data = callbackQuery.data;
    const chatId = callbackQuery.message.chat.id;
    const messageId = callbackQuery.message.message_id;

    try {
        await bot.answerCallbackQuery(callbackQuery.id);

        const user = await getOrCreateUser(
            userId,
            callbackQuery.from.username,
            callbackQuery.from.first_name
        );

        if (!user) {
            bot.sendMessage(chatId, '❌ Error loading data. Use /start');
            return;
        }

        let responseText = '';

        switch (data) {
            case 'balance':
                responseText = `💰 <b>Your Balance</b>\n\n` +
                    `💵 Current: <b>$${user.balance.toFixed(2)}</b>\n` +
                    `👥 Referrals: <b>${user.referrals_count}</b>\n` +
                    `📈 Total Earned: <b>$${user.total_earned.toFixed(2)}</b>\n\n` +
                    `💳 Min Withdrawal: $${MIN_WITHDRAWAL}`;
                break;

            case 'referrals':
                responseText = `👥 <b>Your Referrals</b>\n\n` +
                    `📊 Total: <b>${user.referrals_count}</b>\n` +
                    `💰 Earned: <b>$${user.total_earned.toFixed(2)}</b>\n\n` +
                    `🔗 <b>Your Link:</b>\n<code>t.me/${BOT_USERNAME}?start=${user.referral_code}</code>\n\n` +
                    `Share to earn $${PER_REFERRAL} per referral!`;
                break;

            case 'withdraw':
                if (user.balance < MIN_WITHDRAWAL) {
                    responseText = `❌ <b>Insufficient Balance</b>\n\n` +
                        `💵 Your Balance: <b>$${user.balance.toFixed(2)}</b>\n` +
                        `📊 Minimum Required: <b>$${MIN_WITHDRAWAL}</b>\n\n` +
                        `You need <b>$${(MIN_WITHDRAWAL - user.balance).toFixed(2)}</b> more to withdraw.`;
                } else if (!user.binance_id) {
                    responseText = `⚠️ <b>Binance ID Not Set</b>\n\n` +
                        `Please set your Binance ID first:\n<code>/binance YOUR_BINANCE_ID</code>\n\n` +
                        `💳 Withdrawal Method: ${WITHDRAWAL_METHOD}`;
                } else {
                    const withdrawAmount = user.balance;
                    
                    await supabase.from('withdrawals').insert({
                        user_id: userId,
                        amount: withdrawAmount,
                        status: 'pending',
                        binance_id: user.binance_id
                    });

                    await updateBalance(userId, 0, user.referrals_count, user.total_earned);

                    responseText = `✅ <b>Withdrawal Submitted!</b>\n\n` +
                        `💵 Amount: <b>$${withdrawAmount.toFixed(2)}</b>\n` +
                        `📝 To: <code>${user.binance_id}</code>\n` +
                        `💳 Method: ${WITHDRAWAL_METHOD}\n\n` +
                        `⏳ Processing time: 24-48 hours`;
                }
                break;

            case 'settings':
                responseText = `⚙️ <b>Settings</b>\n\n` +
                    `👤 Username: @${user.username || 'Not set'}\n` +
                    `📝 Binance ID: <code>${user.binance_id || 'Not set'}</code>\n\n` +
                    `To update Binance ID:\n<code>/binance YOUR_NEW_ID</code>`;
                break;

            case 'stats':
                responseText = `📊 <b>Statistics</b>\n\n` +
                    `💰 Balance: <b>$${user.balance.toFixed(2)}</b>\n` +
                    `👥 Referrals: <b>${user.referrals_count}</b>\n` +
                    `📈 Total Earned: <b>$${user.total_earned.toFixed(2)}</b>\n` +
                    `💵 Per Referral: <b>$${PER_REFERRAL}</b>\n\n` +
                    `🔗 Share your link to earn more!`;
                break;

            default:
                responseText = 'Unknown action. Use /start';
        }

        await bot.editMessageText(responseText, {
            chat_id: chatId,
            message_id: messageId,
            parse_mode: 'HTML',
            reply_markup: getMainKeyboard()
        });
    } catch (error) {
        console.error('Callback error:', error);
        // If edit fails, send new message
        if (error.message && error.message.includes('message is not modified')) {
            return; // Ignore if message unchanged
        }
        bot.sendMessage(chatId, '❌ Error processing request. Please try /start');
    }
});

// Handle any other messages
bot.on('message', async (msg) => {
    if (msg.text && (
        msg.text.startsWith('/start') ||
        msg.text.startsWith('/binance') ||
        msg.text.startsWith('/help')
    )) return;

    const chatId = msg.chat.id;
    const firstName = msg.from.first_name;

    bot.sendMessage(
        chatId,
        `👋 Hello${firstName ? ' ' + firstName : ''}!\n\nUse /start to begin earning or /help for instructions.`,
        { reply_markup: getMainKeyboard() }
    );
});

// Health check endpoint for Railway
app.get('/', (req, res) => {
    res.json({
        status: 'running',
        bot: BOT_USERNAME,
        timestamp: new Date().toISOString()
    });
});

app.get('/health', (req, res) => {
    res.json({ status: 'healthy' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🤖 ${BOT_USERNAME} is running!`);
    console.log(`🌐 Server listening on port ${PORT}`);
    console.log(`📊 Per Referral: $${PER_REFERRAL}`);
    console.log(`💳 Min Withdrawal: $${MIN_WITHDRAWAL}`);
});
