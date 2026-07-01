// ================================================
// ⚡ B3R RP — Instant Interview Purchase Bot
//    Discord Coding Store | Claude Powered
// ================================================

const {
    Client, GatewayIntentBits, EmbedBuilder, SlashCommandBuilder,
    REST, Routes, ActionRowBuilder, ButtonBuilder, ButtonStyle,
    PermissionFlagsBits, ChannelType
} = require('discord.js');
const fs = require('fs');

// ✅ الإعدادات — Environment Variables (Railway)
const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;
const CATEGORY_ID = process.env.CATEGORY_ID;       // كاتيجوري تذاكر المقابلة الفورية
const ADMIN_ROLE_ID = process.env.ADMIN_ROLE_ID;   // رول الأدمن/الإدارة اللي بيتابع التذاكر
const LOG_CHANNEL_ID = process.env.LOG_CHANNEL_ID; // روم اللوجز (اختياري)
const PRICE = process.env.PRICE || '15$';          // السعر — تقدر تغيره من الـ Variables

// ✅ قاعدة البيانات — تيكت واحد مفتوح لكل يوزر
const DB_PATH = './instant_tickets.json';
function loadDB() {
    if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, '{}');
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}
function saveDB(data) {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers
    ]
});

const commands = [
    new SlashCommandBuilder()
        .setName('instant-interview-setup')
        .setDescription('إنشاء رسالة شراء المقابلة الفورية (للأدمن فقط)')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
];

client.once('ready', async () => {
    console.log(`✅ البوت شغال: ${client.user.tag}`);
    const rest = new REST({ version: '10' }).setToken(TOKEN);
    try {
        await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
        console.log('✅ الأوامر اتسجلت!');
    } catch (err) {
        console.error('❌ خطأ في تسجيل الأوامر:', err);
    }
});

// ✅ رسالة الشراء (زي اللي في الصورة)
function buildPanelEmbed() {
    return new EmbedBuilder()
        .setColor('#F1C40F')
        .setTitle('⚡ شراء المقابلة الفورية لدخول المدينة')
        .setDescription(
            `لفتح تذكرة شراء مقابلة فورية، برجاء الضغط على الزر.\n\n` +
            `💵 **السعر:** ${PRICE}\n\n` +
            `⚠️ هذه التذاكر **للمقابلات الفورية فقط**، أي تذكرة لغير هذا الغرض هيتم غلقها تلقائياً.`
        )
        .setFooter({ text: 'B3R RP | المقابلة الفورية' });
}

function buildOpenRow() {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('open_instant_ticket')
            .setLabel('فتح التذكرة')
            .setEmoji('📩')
            .setStyle(ButtonStyle.Primary)
    );
}

function buildCloseRow() {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('mark_paid')
            .setLabel('تم الدفع')
            .setEmoji('✅')
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId('close_instant_ticket')
            .setLabel('إغلاق التذكرة')
            .setEmoji('🔒')
            .setStyle(ButtonStyle.Danger)
    );
}

client.on('interactionCreate', async (interaction) => {

    // ─── SLASH COMMAND: /instant-interview-setup ──────────
    if (interaction.isChatInputCommand() && interaction.commandName === 'instant-interview-setup') {
        await interaction.channel.send({ embeds: [buildPanelEmbed()], components: [buildOpenRow()] });
        await interaction.reply({ content: '✅ تم إنشاء رسالة شراء المقابلة الفورية.', ephemeral: true });
        return;
    }

    // ─── BUTTON: فتح تذكرة الشراء ──────────────────
    if (interaction.isButton() && interaction.customId === 'open_instant_ticket') {
        const db = loadDB();
        const key = interaction.user.id;
        const existing = db[key];

        if (existing && existing.status === 'open') {
            // ✅ تأكد إن الروم لسه موجود قبل ما نمنعه يفتح واحد جديد
            const channelStillExists = interaction.guild.channels.cache.has(existing.channelId)
                || await interaction.guild.channels.fetch(existing.channelId).catch(() => null);

            if (channelStillExists) {
                return interaction.reply({
                    content: `⚠️ عندك تذكرة مفتوحة بالفعل: <#${existing.channelId}>`,
                    ephemeral: true
                });
            }
            delete db[key];
            saveDB(db);
        }

        await interaction.deferReply({ ephemeral: true });

        const ticketChannel = await interaction.guild.channels.create({
            name: `مقابلة-فورية-${interaction.user.username}`,
            type: ChannelType.GuildText,
            parent: CATEGORY_ID,
            permissionOverwrites: [
                {
                    id: interaction.guild.roles.everyone,
                    deny: [PermissionFlagsBits.ViewChannel]
                },
                {
                    id: interaction.user.id,
                    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
                },
                {
                    id: ADMIN_ROLE_ID,
                    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
                }
            ]
        });

        db[key] = {
            channelId: ticketChannel.id,
            status: 'open',
            paid: false,
            createdAt: new Date().toISOString()
        };
        saveDB(db);

        const infoEmbed = new EmbedBuilder()
            .setColor('#F1C40F')
            .setTitle('⚡ تذكرة مقابلة فورية')
            .setDescription(
                `أهلاً <@${interaction.user.id}> 👋\n\n` +
                `💵 **السعر:** ${PRICE}\n\n` +
                `برجاء إرسال إثبات الدفع هنا، وانتظر فريق الإدارة للتأكيد وبدء المقابلة الفورية.\n\n` +
                `⚠️ هذه التذكرة للمقابلات الفورية فقط، أي استخدام آخر هيتم غلق التذكرة تلقائياً.`
            )
            .setFooter({ text: 'B3R RP | المقابلة الفورية' })
            .setTimestamp();

        await ticketChannel.send({
            content: `<@${interaction.user.id}> | <@&${ADMIN_ROLE_ID}>`,
            embeds: [infoEmbed],
            components: [buildCloseRow()]
        });

        await interaction.editReply({ content: `✅ تم فتح تذكرتك: <#${ticketChannel.id}>` });

        if (LOG_CHANNEL_ID) {
            try {
                const logChannel = await client.channels.fetch(LOG_CHANNEL_ID);
                await logChannel.send({ content: `⚡ تذكرة مقابلة فورية جديدة بواسطة <@${interaction.user.id}> — <#${ticketChannel.id}>` });
            } catch (err) {
                console.error('❌ خطأ في إرسال اللوج:', err);
            }
        }
        return;
    }

    // ─── BUTTON: تأكيد الدفع (للأدمن فقط) ──────────────────
    if (interaction.isButton() && interaction.customId === 'mark_paid') {
        if (!interaction.member.roles.cache.has(ADMIN_ROLE_ID)) {
            return interaction.reply({ content: '❌ الزرار ده للإدارة بس.', ephemeral: true });
        }

        const db = loadDB();
        const ownerId = Object.keys(db).find(uid => db[uid].channelId === interaction.channel.id);
        if (ownerId) {
            db[ownerId].paid = true;
            saveDB(db);
        }

        await interaction.reply({ content: `✅ تم تأكيد الدفع بواسطة <@${interaction.user.id}> — ممكن تبدأ المقابلة الفورية دلوقتي.` });

        if (LOG_CHANNEL_ID) {
            try {
                const logChannel = await client.channels.fetch(LOG_CHANNEL_ID);
                await logChannel.send({ content: `✅ تم تأكيد الدفع لتذكرة <#${interaction.channel.id}> بواسطة <@${interaction.user.id}>` });
            } catch (err) {
                console.error('❌ خطأ في إرسال اللوج:', err);
            }
        }
        return;
    }

    // ─── BUTTON: إغلاق التذكرة ──────────────────
    if (interaction.isButton() && interaction.customId === 'close_instant_ticket') {
        const db = loadDB();
        const ownerId = Object.keys(db).find(uid => db[uid].channelId === interaction.channel.id);

        await interaction.reply({ content: '🔒 هيتم إغلاق التذكرة خلال 5 ثواني...' });

        if (ownerId) {
            db[ownerId].status = 'closed';
            saveDB(db);
        }

        if (LOG_CHANNEL_ID) {
            try {
                const logChannel = await client.channels.fetch(LOG_CHANNEL_ID);
                await logChannel.send({ content: `🔒 تم إغلاق التذكرة <#${interaction.channel.id}> بواسطة <@${interaction.user.id}>` });
            } catch (err) {
                console.error('❌ خطأ في إرسال اللوج:', err);
            }
        }

        setTimeout(async () => {
            try {
                await interaction.channel.delete();
            } catch (e) { }
        }, 5000);
        return;
    }
});

client.login(TOKEN);
