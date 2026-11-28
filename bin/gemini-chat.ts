#!/usr/bin/env node
import readline from 'node:readline';
import { GoogleGenerativeAI, type ChatSession, type Content } from '@google/generative-ai';

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('❌ Please set your GEMINI_API_KEY environment variable. Get it from https://aistudio.google.com/app/apikey');
  process.exit(1);
}

const genAI = new GoogleGenerativeAI(apiKey);
const model = genAI.getGenerativeModel({ model: 'gemini-pro' });

let chat: ChatSession;
const history: Content[] = [];

async function main() {
  console.log('🤖 Gemini Pro CLI ready! Type your message (or /clear, /exit, /help)');
  chat = model.startChat({
    history: [],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 2048,
    },
  });

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: '\nYou > ',
  });

  rl.prompt();

  rl.on('line', async (line) => {
    const input = line.trim();
    if (input === '/exit') {
      console.log('👋 Bye!');
      rl.close();
      return;
    }
    if (input === '/clear') {
      history.length = 0;
      chat = model.startChat({ history: [] });
      console.log('🧹 Chat history cleared.');
      rl.prompt();
      return;
    }
    if (input === '/help') {
      console.log('/exit - Quit\n/clear - Clear history\n/help - Show this');
      rl.prompt();
      return;
    }
    if (!input) {
      rl.prompt();
      return;
    }

    console.log('Gemini ▷');
    try {
      const result = await chat.sendMessage(input);
      const response = result.response.text();
      console.log(response);
      history.push({ role: 'user', parts: [{ text: input }] });
      history.push({ role: 'model', parts: [{ text: response }] });
    } catch (error: unknown) {
      console.error('❌ Error:', error instanceof Error ? error.message : String(error));
    }
    rl.prompt();
  });

  rl.on('close', () => {
    process.exit(0);
  });
}

main().catch(console.error);

