/** Convertit un MP3 en WAV PCM 16 bits (décodage par le navigateur, aucun envoi au serveur). */
export async function mp3VersWav(mp3: Uint8Array): Promise<Blob> {
  const ctx = new AudioContext();
  try {
    const t = await ctx.decodeAudioData(mp3.slice().buffer);
    const canaux = t.numberOfChannels, frequence = t.sampleRate, n = t.length;
    const donnees = canaux * n * 2;
    const vue = new DataView(new ArrayBuffer(44 + donnees));
    const ecrire = (pos: number, texte: string) => [...texte].forEach((c, i) => vue.setUint8(pos + i, c.charCodeAt(0)));
    ecrire(0, "RIFF");
    vue.setUint32(4, 36 + donnees, true);
    ecrire(8, "WAVE");
    ecrire(12, "fmt ");
    vue.setUint32(16, 16, true);
    vue.setUint16(20, 1, true); // PCM
    vue.setUint16(22, canaux, true);
    vue.setUint32(24, frequence, true);
    vue.setUint32(28, frequence * canaux * 2, true);
    vue.setUint16(32, canaux * 2, true);
    vue.setUint16(34, 16, true);
    ecrire(36, "data");
    vue.setUint32(40, donnees, true);
    const pistes = Array.from({ length: canaux }, (_, c) => t.getChannelData(c));
    let pos = 44;
    for (let i = 0; i < n; i++)
      for (const p of pistes) {
        const v = Math.max(-1, Math.min(1, p[i]));
        vue.setInt16(pos, v < 0 ? v * 0x8000 : v * 0x7fff, true);
        pos += 2;
      }
    return new Blob([vue], { type: "audio/wav" });
  } finally {
    ctx.close();
  }
}
