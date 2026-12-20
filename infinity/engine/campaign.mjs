// ============================================================================
// Spellaho : INFINITY — Campagne Narrative d'Aetheria (6 Chapitres)
// ----------------------------------------------------------------------------
// Respecte fidèlement le canon d'Aetheria : Bordeciel, la Ruche de Rena,
// Daemon & les Robots antiques, les Marées d'Umi, la Cour d'Ulgod, et
// l'Avènement de Bhaal & Nilith.
// ============================================================================

import { createMatch } from "./match.mjs";
import { recordResourceChange } from "./summoning.mjs";

export const CAMPAIGN_CHAPTERS = Object.freeze([
  {
    id: "ch1-bordeciel",
    number: 1,
    realm: "Royaume de Bordeciel",
    title: "L'Éveil du Portail",
    heroPortrait: "../infinity/art27/johanna.webp",
    enemyPortrait: "../infinity/art27/marinehote.webp",
    enemyName: "Marinéhote d'Elturel",
    enemyDeckId: "blanc-vert",
    enemyDeityId: "aldia",
    enemyLife: 16,
    difficulty: "initie",
    personality: "aldia",
    enableEvents: false,
    intro: [
      { speaker: "Johanna Bordeciel", text: "Les cinq runes du Portail ancien frémissent. Une faille s'est ouverte au-dessus de Bordeciel." },
      { speaker: "Marinéhote d'Elturel", text: "Avant de traverser les royaumes d'Aetheria, prouve que tu maîtrises l'harmonie de la Lumière et de la Nature." }
    ],
    outro: "Le sceau de Bordeciel s'illumine. Aldia reconnaît ta valeur et t'ouvre la route vers la Canopée.",
    rewards: { or: 150, sceaux: 2, cristaux: 1, fragments: 0 }
  },
  {
    id: "ch2-ruche",
    number: 2,
    realm: "Canopée de la Ruche",
    title: "Le Murmure des Parasites",
    heroPortrait: "../Images/Héro de Rena.webp",
    enemyPortrait: "../Images/Reine Parasite.webp",
    enemyName: "Reine Parasite de Rena",
    enemyDeckId: "bleu-vert",
    enemyDeityId: "rena",
    enemyLife: 18,
    difficulty: "aventurier",
    personality: "daemon",
    enableEvents: false,
    intro: [
      { speaker: "Héro de Rena", text: "La Ruche s'agite depuis que les énergies d'Aetheria se sont réveillées. Les larves déferlent hors des racines." },
      { speaker: "Reine Parasite", text: "Seul celui qui résiste à l'essaim mérite d'entendre la voix de Rena." }
    ],
    outro: "L'essaim s'incline. La sève primordiale te confie de nouveaux Sceaux d'Invocation.",
    rewards: { or: 200, sceaux: 3, cristaux: 1, fragments: 1 }
  },
  {
    id: "ch3-anciens",
    number: 3,
    realm: "Citadelle des Anciens",
    title: "Le Secret de Daemon",
    heroPortrait: "../infinity/art27/aventurier-mythique-daemon.webp",
    enemyPortrait: "../infinity/art27/robot-antique-creation-divine.webp",
    enemyName: "Daemon & le Réseau Antique",
    enemyDeckId: "blanc-bleu",
    enemyDeityId: "aldia",
    enemyLife: 20,
    difficulty: "aventurier",
    personality: "daemon",
    enableEvents: true,
    intro: [
      { speaker: "Daemon", text: "J'ai traversé bien des morts et des renaissances pour protéger ces automates oubliés." },
      { speaker: "Daemon", text: "Affronte le Réseau Antique et vois si ta stratégie tient face à l'immortalité." }
    ],
    outro: "Les automates antiques abaissent leurs boucliers. Daemon t'enseigne le secret des évolutions.",
    rewards: { or: 240, sceaux: 3, cristaux: 2, fragments: 1 }
  },
  {
    id: "ch4-abysses",
    number: 4,
    realm: "Océania — Cité Engloutie",
    title: "La Colère des Marées",
    heroPortrait: "../infinity/art27/mage-supreme-claudia.webp",
    enemyPortrait: "../Images/Dieux/Umi.webp",
    enemyName: "Umi, Souverain des Océans",
    enemyDeckId: "rouge-bleu",
    enemyDeityId: "umi",
    enemyLife: 22,
    difficulty: "stratege",
    personality: "umi",
    enableEvents: true,
    intro: [
      { speaker: "Mage Suprême Claudia", text: "Les archives d'Océania s'enfoncent sous les vagues. Umi met à l'épreuve notre sang-froid." },
      { speaker: "Umi", text: "Ton élan se figera dans les abysses si tu ne sais pas lire le rythme des marées." }
    ],
    outro: "Les flots se calment. Les Archives de l'Éternité résonnent désormais dans ton Sanctuaire.",
    rewards: { or: 280, sceaux: 4, cristaux: 2, fragments: 2 }
  },
  {
    id: "ch5-ulgod",
    number: 5,
    realm: "Forge d'Ulgod",
    title: "La Cour Infernale",
    heroPortrait: "../infinity/art27/comte-thaelion.webp",
    enemyPortrait: "../infinity/art27/ulgod.webp",
    enemyName: "Ulgod, Dieu de l'Enfer",
    enemyDeckId: "rouge-noir-ulgod",
    enemyDeityId: "ulgod",
    enemyLife: 25,
    difficulty: "stratege",
    personality: "ulgod",
    enableEvents: true,
    intro: [
      { speaker: "Archidiable Nazar", text: "Amrin et Ragast rassemblent les légions de la Cour. Le brasier réclame un duel sans merci." },
      { speaker: "Ulgod", text: "Montre-moi ta fureur ou retourne en cendres !" }
    ],
    outro: "Même le brasier d'Ulgod s'écarte devant ta maîtrise. Un seul sanctuaire demeure dans l'ombre.",
    rewards: { or: 350, sceaux: 5, cristaux: 3, fragments: 2 }
  },
  {
    id: "ch6-ascension",
    number: 6,
    realm: "Trône du Néant — Final",
    title: "L'Ascension d'Aetheria",
    heroPortrait: "../Images/Noxis Drathis_sans_watermark.webp",
    enemyPortrait: "../infinity/art27/bhaal.webp",
    enemyName: "Bhaal & Nilith, Juges d'Aetheria",
    enemyDeckId: "rouge-noir",
    enemyDeityId: "bhaal",
    enemyLife: 30,
    difficulty: "archimage",
    personality: "bhaal",
    enableEvents: true,
    intro: [
      { speaker: "Noxis Drathis", text: "Toutes les énergies convergent ici. Bhaal et Nilith s'apprêtent à sceller le destin d'Aetheria." },
      { speaker: "Bhaal", text: "Seul un véritable Architecte de l'Infini peut briser le cycle de la mort !" }
    ],
    outro: "Les cinq énergies d'Aetheria s'unissent en harmonie ! Tu es couronné Champion de l'Ascension d'Aetheria.",
    rewards: { or: 500, sceaux: 8, cristaux: 5, fragments: 5 }
  }
]);

export function createCampaignMatch(chapterId, playerDeckSpec, playerDeityId, playerName, catalog) {
  const ch = CAMPAIGN_CHAPTERS.find((c) => c.id === chapterId) || CAMPAIGN_CHAPTERS[0];
  return {
    chapter: ch,
    match: createMatch({
      mode: "campaign",
      seed: 7000 + ch.number * 131,
      playerName: playerName || "Invocateur",
      playerDeckSpec,
      playerDeityId: playerDeityId || playerDeckSpec.deityId,
      opponentName: ch.enemyName,
      opponentAvatar: ch.enemyPortrait,
      opponentDeckId: ch.enemyDeckId,
      opponentDeityId: ch.enemyDeityId,
      playerLife: 22,
      opponentLife: ch.enemyLife,
      enableEvents: ch.enableEvents,
      raidBoss: ch.number === 6 ? { id: "camp-final", name: ch.enemyName, currentPhase: 1, phase2Token: "zombie-ressuscite" } : null
    }, catalog)
  };
}

export function grantCampaignRewards(profile, chapter) {
  const firstClear = !profile.campaignProgress.completedChapters.includes(chapter.id);
  if (firstClear) {
    profile.campaignProgress.completedChapters.push(chapter.id);
    for (const [resId, amount] of Object.entries(chapter.rewards)) {
      if (amount > 0) {
        profile.resources[resId] = (profile.resources[resId] || 0) + amount;
        recordResourceChange(profile, resId, amount, `Campagne Ch.${chapter.number} : ${chapter.title}`);
      }
    }
    profile.xp += 180 + chapter.number * 40;
  }
  return { firstClear, rewards: firstClear ? chapter.rewards : null };
}
