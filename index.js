require('dotenv').config();
const fs = require('fs');
const { Client, GatewayIntentBits } = require('discord.js');

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates] });

const token = process.env.DISCORD_TOKEN;
const channelId = '1404228079294877746'; // ID canal anunțuri

const voiceTimes = new Map(); // userId -> total timp în secunde
const activeVoice = new Map(); // userId -> timestamp intrare

const rankRoles = [
  { time: 60 * 60, roleId: '1388898248911224902' },  // 60 minute
  { time: 180 * 60, roleId: '1388899120722350173' }, // 180 minute
  { time: 360 * 60, roleId: '1388900432176222228' }, // 360 minute
  { time: 600 * 60, roleId: '1388906106637783242' }, // 600 minute
  { time: 900 * 60, roleId: '1388906650391543828' }, // 900 minute
  { time: 1200 * 60, roleId: '1388926620760277202' }, // 1200 minute
];

const dataFile = './data.json';

// Încarcă datele din data.json, dacă există
function loadData() {
  try {
    if (fs.existsSync(dataFile)) {
      const data = fs.readFileSync(dataFile, 'utf8');
      const obj = JSON.parse(data);
      for (const [key, value] of Object.entries(obj)) {
        voiceTimes.set(key, value);
      }
      console.log('Date încărcate din data.json');
    }
  } catch (err) {
    console.error('Eroare la încărcarea datelor:', err);
  }
}

// Salvează datele în data.json
function saveData() {
  try {
    const obj = Object.fromEntries(voiceTimes);
    fs.writeFileSync(dataFile, JSON.stringify(obj, null, 2), 'utf8');
    console.log('Date salvate în data.json');
  } catch (err) {
    console.error('Eroare la salvarea datelor:', err);
  }
}

loadData();

client.once('ready', () => {
  console.log(`Botul este online: ${client.user.tag}`);
});

client.on('voiceStateUpdate', async (oldState, newState) => {
  const userId = newState.id;

  // User a intrat în voice
  if (!oldState.channel && newState.channel) {
    activeVoice.set(userId, Date.now());
  }

  // User a ieșit din voice
  if (oldState.channel && !newState.channel) {
    if (activeVoice.has(userId)) {
      const joinTime = activeVoice.get(userId);
      const diff = Math.floor((Date.now() - joinTime) / 1000);

      const total = (voiceTimes.get(userId) || 0) + diff;
      voiceTimes.set(userId, total);

      saveData(); // Salvează după actualizare

      activeVoice.delete(userId);

      console.log(`User ${userId} a stat pe voice ${diff} secunde. Total: ${total} secunde.`);

      const guild = newState.guild;
      const member = guild.members.cache.get(userId);
      const channel = guild.channels.cache.get(channelId);

      for (const rank of rankRoles) {
        if (total >= rank.time) {
          const role = guild.roles.cache.get(rank.roleId);
          if (role && member && !member.roles.cache.has(role.id)) {
            try {
              await member.roles.add(role);
              console.log(`Am adăugat rolul ${role.name} pentru user ${userId}`);

              if (channel) {
                const totalMinutes = Math.floor(total / 60);
                channel.send(`🎉 Felicitări ${member}, datorită activității tale pe voice ai primit rolul **${role.name}**! Ai petrecut în total **${totalMinutes} minute** pe voice.`);
              }
            } catch (err) {
              console.error(`Eroare la adăugat rol: ${err}`);
            }
          }
        }
      }
    }
  }
});

// Salvează la închidere
process.on('exit', () => saveData());
process.on('SIGINT', () => { saveData(); process.exit(); });

client.login(token);
