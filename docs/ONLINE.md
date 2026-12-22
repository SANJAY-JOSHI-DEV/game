# दोस्तों के साथ ऑनलाइन खेलना

ऑनलाइन रूम का कोड तैयार है। इसे चलाने के लिए गेम को एक सर्वर पर डालना होता है। यह काम फ़ोन के ब्राउज़र से एक बार करना है।

## सर्वर पर डालने के कदम (Cloudflare, फ्री प्लान)

1. `dash.cloudflare.com` पर अपना फ्री अकाउंट बनाएँ।
2. **Workers & Pages** में जाकर **Create** दबाएँ और GitHub repository जोड़ने वाला विकल्प (**Import a repository**) चुनें।
3. GitHub की अनुमति माँगने पर सिर्फ़ `game` repository चुनें।
4. नाम `kabza-kar` ही रखें। Build command खाली छोड़ें। Deploy command `npx wrangler deploy` रहने दें।
5. **Deploy** दबाएँ। अंत में `https://kabza-kar.<आपका-नाम>.workers.dev` जैसा लिंक मिलेगा। यही गेम का लिंक है।

इसके बाद `main` में हर नया merge अपने आप इसी लिंक पर आ जाएगा। Cloudflare के बटनों के नाम कभी-कभी थोड़े बदलते हैं।

## खेलना

- **Play with friends**, फिर **Create a room** दबाएँ। 6 अंकों का कोड बनेगा।
- **Share on WhatsApp** या **Copy link** से दोस्त को भेजें। दोस्त लिंक खोले या कोड लिखे।
- एक रूम में 8 लोग और 5 बॉट होते हैं। नेट कटने पर गेम खुद दोबारा जुड़ता है और वही ज़मीन और किरदार मिलता है।
- रूम सर्वर पर सेव रहता है। जब कोई अंदर न हो तो दुनिया रुक जाती है। 30 दिन तक न खोला गया रूम मिट जाता है।
- जगह उसी ब्राउज़र से जुड़ी है जिससे आप आए थे। ब्राउज़र का डेटा मिटाने पर नया किरदार मिलेगा।

## फ्री सर्वर की सीमा

| विकल्प | क्या मिलता है | कमी |
|---|---|---|
| **Cloudflare Workers (चुना गया)** | गेम की फ़ाइलें असीमित मुफ़्त; रोज़ 1 लाख request; रूम के लिए रोज़ 13,000 GB-s, यानी सब रूम मिलाकर करीब 28 घंटे; 5 GB सेव | सीमा पूरी होने पर रूम अगले दिन (भारत में सुबह 5:30) तक बंद रहते हैं। अकेले वाला गेम चलता रहता है |
| साधारण फ्री Node होस्ट | सामान्य सर्वर | अक्सर खाली रहने पर सो जाता है और फ्री में सेव डिस्क नहीं देता, इसलिए नहीं चुना |

स्रोत: [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [static assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) (दिसंबर 2026 में देखा गया)।

## For developers

- `src/core/room.js`: one room, no platform code. The server decides everything; phones send orders and stick input only.
- `server/index.js`: Worker and Durable Object, WebSocket, saving every 30 s and when the last person leaves.
- `src/app/remote.js`: the phone's side. Your own walk is predicted and corrected; others are shown 0.16 s behind.
- State goes out 10 times a second; stick input goes in at most 10 times a second and only when it changes.
- Run it locally: `npm install && npm run online`. Settings are in `wrangler.jsonc`; `.assetsignore` keeps everything but the game's own files off the server.
