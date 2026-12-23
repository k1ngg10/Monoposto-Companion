// Sponsor identities and original artwork also support existing contracts.
// The three selectable financial profiles are defined separately below.
import { EXTRA_TEAMS, EXTRA_ENGINES } from './constructors.js';
import { LOGO_DATA } from './logoData.js?v=20261022m';

const WHITE_WELL = 'linear-gradient(135deg, #ffffff 0%, #f1f4f9 100%)';

const partnerPool = {
  porsche: [
    {
      id: 'applemusic', name: 'Apple Music', role: 'Title Sponsor / Entertainment',
      logo: 'assets/logos/applemusic.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'tagheuer', name: 'TAG Heuer', role: 'Official Timekeeper & Performance Partner',
      logo: 'assets/logos/tagheuer.svg',
      logoBg: 'linear-gradient(135deg, #262c36 0%, #141820 100%)',
    },
    {
      id: 'boss', name: 'BOSS', role: 'Official Team Apparel & Lifestyle Partner',
      logo: 'assets/logos/boss.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'mobil1', name: 'Mobil 1', role: 'Fuel & Lubricants Partner',
      logo: 'assets/logos/mobil1.svg',
      logoBg: WHITE_WELL,
    }
  ],
  haas: [
    {
      id: 'tgr', name: 'Toyota Gazoo Racing (TGR)', role: 'Title Technical Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/d/d2/Toyota_Gazoo_Racing_logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'haascnc', name: 'Haas Automation', role: 'Founding CNC & Manufacturing Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/a/ae/Haas_Automation_Logo.png',
      logoBg: WHITE_WELL,
    },
    {
      id: 'playngo', name: "Play'n GO", role: 'Official Entertainment Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/7/7d/PLAYNGO_LOGO.png',
      logoBg: WHITE_WELL,
    },
    {
      id: 'exein', name: 'Exein', role: 'Embedded Cybersecurity Partner',
      logo: 'https://i.postimg.cc/v8pCHQPF/68824c8009d127986a1f489d-exein-logo.jpg',
      logoBg: WHITE_WELL,
    }
  ],
  redbull: [
    {
      id: 'oracle', name: 'Oracle', role: 'Title Sponsor / Tech Provider',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/5/50/Oracle_logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'ford', name: 'Ford', role: 'Technical & Engine Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/a/a0/Ford_Motor_Company_Logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'mobil1rb', name: 'Mobil 1', role: 'Fuel & Lubricants Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/5/5c/Mobil1_logo.png',
      logoBg: WHITE_WELL,
    },
    {
      id: '1password', name: '1Password', role: 'Official Cybersecurity Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/0/02/1Password_wordmark_blue_2023.svg',
      logoBg: WHITE_WELL,
    }
  ],
  mercedes: [
    {
      id: 'petronas', name: 'Petronas', role: 'Title Sponsor / Fuel & Oil',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/c/c6/PETRONAS_Logo_%282013%29.png',
      logoBg: WHITE_WELL,
    },
    {
      id: 'ineos', name: 'INEOS', role: 'Principal Partner & Team Co-Owner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/9/91/INEOS_logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'microsoft', name: 'Microsoft', role: 'Tech & Cloud Infrastructure',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/9/96/Microsoft_logo_%282012%29.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'adidasmerc', name: 'Adidas', role: 'Official Kit & Luxury Lifestyle Gear',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/2/20/Adidas_Logo.svg',
      logoBg: WHITE_WELL,
    }
  ],
  ferrari: [
    {
      id: 'hp', name: 'HP', role: 'Title Sponsor / Tech Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/a/ad/HP_logo_2012.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'shell', name: 'Shell', role: 'Historical Fuel & Primary Innovation Partner',
      logo: 'assets/logos/sp-shell.svg',
      logoBg: 'linear-gradient(135deg, #dd1d21 0%, #960f12 100%)',
    },
    {
      id: 'unicredit', name: 'UniCredit', role: 'Major Global Banking Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/9/9c/Unicredit_logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'pumafer', name: 'PUMA', role: 'Official Team Apparel & Racewear',
      logo: 'https://upload.wikimedia.org/wikipedia/fr/7/72/Puma.svg',
      logoBg: WHITE_WELL,
    }
  ],
  mclaren: [
    {
      id: 'mastercard', name: 'Mastercard', role: 'Title Sponsor / Finance',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/2/2a/Mastercard-logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'okx', name: 'OKX', role: 'Major Crypto & Digital Exchange Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/e/e4/OKX_Logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'google', name: 'Google Chrome', role: 'Primary Tech & Browser Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/e/e1/Google_Chrome_icon_%28February_2022%29.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'gemini', name: 'Gemini', role: 'Official Cloud & Ecosystem Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/1/1d/Google_Gemini_icon_2025.svg',
      logoBg: WHITE_WELL,
    }
  ],
  aston: [
    {
      id: 'aramco', name: 'Aramco', role: 'Title Sponsor / Energy & Chemicals',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/b/b9/Saudi_Aramco_logo_without_star.png',
      logoBg: WHITE_WELL,
    },
    {
      id: 'hondaaston', name: 'Honda', role: 'Works Engine Partner',
      logo: 'https://i.postimg.cc/3rzJ3P42/c260113eng-01.jpg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'cognizant', name: 'Cognizant', role: 'Primary IT & Digital Consulting Sponsor',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/4/43/Cognizant_logo_2022.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'jcb', name: 'JCB', role: 'Official Heavy Machinery & Engineering Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/e/ea/JCB_%28J.C._Bamford_Excavators_Limited%29_logo.svg',
      logoBg: WHITE_WELL,
    }
  ],
  williams: [
    {
      id: 'atlassian', name: 'Atlassian', role: 'Title Sponsor / Software & Tech Workflow',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/4/4d/Atlassian-logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'barclays', name: 'Barclays', role: 'Major Banking & Financial Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/a/ad/Barclays-Logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'claude', name: 'Claude', role: 'Official Digital & Systems Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/8/8a/Claude_AI_logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'duracell', name: 'Duracell', role: 'Prominent Battery & Electronics Sponsor',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/6/65/Duracell_logo.svg',
      logoBg: WHITE_WELL,
    }
  ],
  audi: [
    {
      id: 'revolut', name: 'Revolut', role: 'Title Sponsor / Fintech Banking',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/7/73/Revolut_logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'bp', name: 'bp', role: 'Fuel & Oil Innovation Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/en/d/d2/BP_Helios_logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'ninjaone', name: 'NinjaOne', role: 'Automated Endpoint Management Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/8/86/NinjaOne_logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'qatarairways', name: 'Qatar Airways', role: 'Tourism & Sovereign Commercial Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/7/75/Qatar_Airways_logo.svg',
      logoBg: WHITE_WELL,
    }
  ],
  cadillac: [
    {
      id: 'gm', name: 'General Motors / Cadillac', role: 'Foundational Auto Manufacturer',
      logo: 'assets/logos/sp-generalmotors.svg',
      logoBg: 'linear-gradient(135deg, #0055a5 0%, #002e5d 100%)',
    },
    {
      id: 'twg', name: 'TWG', role: 'Principal Motorsports Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/4/47/TWG_Motorsports_Logo.png',
      logoBg: WHITE_WELL,
    },
    {
      id: 'tommy', name: 'Tommy Hilfiger', role: 'Official Team Apparel & Fashion House',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/4/43/Tommy_Hilfiger_Logo.png',
      logoBg: WHITE_WELL,
    },
    {
      id: 'ifs', name: 'IFS', role: 'Enterprise Cloud & Asset Management Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/5/59/IFS_logo_2021.png',
      logoBg: WHITE_WELL,
    }
  ],
  bmw: [
    {
      id: 'iqoo', name: 'iQOO', role: 'Title Sponsor / Performance Mobile Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/6/60/Iqoo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'shellbmw', name: 'Shell', role: 'Official Fuel & Lubricants Innovation Partner',
      logo: 'assets/logos/sp-shell.svg',
      logoBg: 'linear-gradient(135deg, #dd1d21 0%, #960f12 100%)',
    },
    {
      id: 'allianz', name: 'Allianz', role: 'Global Financial & Insurance Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/4/4b/Allianz.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'deutschebank', name: 'Deutsche Bank', role: 'Corporate Banking & Capital Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/4/48/Deutsche_Bank-Logo.svg',
      logoBg: WHITE_WELL,
    }
  ],
  byd: [
    {
      id: 'huawei', name: 'Huawei', role: 'Title Sponsor / 5G & Telemetry Systems',
      logo: 'https://upload.wikimedia.org/wikipedia/en/0/04/Huawei_Standard_logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'catl', name: 'CATL', role: 'High-Density Energy Store & Battery Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/0/0d/Contemporary_Amperex_Technology_logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'tencent', name: 'Tencent', role: 'Digital Cloud & Global Media Partner',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/2/22/Tencent_Logo.svg',
      logoBg: WHITE_WELL,
    },
    {
      id: 'lenovo', name: 'Lenovo', role: 'High-Performance CFD & Trackside Computing',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/0/03/Lenovo_Global_Corporate_Logo.png',
      logoBg: WHITE_WELL,
    }
  ]
};

for (const [i, team] of EXTRA_TEAMS.entries()) {
  const partner = ['porsche', 'bmw', 'byd', 'williams'][i % 4];
  partnerPool[team.id] = partnerPool[partner];
}

// 41 Monday payments between the start date and the final Sunday. With
// eleven goal hits, the three pairs earn within $0.05M of one another.
// Upfront cash, steady income and performance risk remain distinct.
export const SPONSOR_WEEKS = 41;
export const RETAINER = 0.35;
const profiles = [
  {strategyTag:'UPFRONT', signingM:6.40, weeklyK:170, goalK:190,
    pitch:'Fund upgrades immediately. Lowest weekly income.'},
  {strategyTag:'BALANCED', signingM:3.85, weeklyK:210, goalK:245,
    pitch:'Mid-range signing and weekly payments. Biggest race bonus.'},
  {strategyTag:'WEEKLY', signingM:1.55, weeklyK:310, goalK:140,
    pitch:'Cover running costs. Smallest signing and race bonuses.'}
];

export function sponsorsOfTeam(teamId, active=[]) {
  const pool=partnerPool[teamId];
  if(!Array.isArray(pool))return [];
  const partners=[pool[0],pool[1],pool[3]];
  // A fourth brand from an older save keeps its place if it was signed.
  // Replace an inactive offer only, so both logos and IDs survive migration.
  if(active?.includes(pool[2].id))partners[active.includes(pool[1].id)?2:1]=pool[2];
  return partners.map((brand,i)=>({...brand,...profiles[i]}));
}
export const TEAM_SPONSORS=Object.fromEntries(Object.keys(partnerPool).map(id=>[id,sponsorsOfTeam(id)]));
export const SPONSORS=TEAM_SPONSORS.porsche;
export function sponsorById(teamId,id) {
  if(id===undefined){id=teamId;teamId='porsche';}
  return sponsorsOfTeam(teamId,[id]).find(sp=>sp.id===id);
}

export function sponsorPair(teamId,ids=[],boardIds=ids) {
  const board=sponsorsOfTeam(teamId,boardIds);
  const valid=Array.isArray(ids)?ids.filter(id=>board.some(sp=>sp.id===id)):[];
  return [...new Set([...valid,...board.map(sp=>sp.id)])].slice(0,2);
}

// Each active contract contributes to the same goal. Keep UI and payout in sync.
export const sponsorTarget = power=>power>=6?5:power>=5?10:14;

export function fmtCompact$(valM) {
  const n = +valM;
  if (Math.abs(n) >= 1) return '$' + n.toFixed(2) + 'M';
  return '$' + Math.round(n * 1000) + 'k';
}

export function sponsorBreakdown(sp,active=true) {
  const multiplier=active?1:RETAINER;
  const signingBonus = sp.signingM*multiplier;
  const weeklyBase = sp.weeklyK*multiplier / 1000;
  const raceGoalBonus = active?sp.goalK/1000:0;
  const seasonTotal = +(signingBonus + weeklyBase * SPONSOR_WEEKS + raceGoalBonus * 22).toFixed(2);
  return {
    signingM: signingBonus,
    weeklyM: weeklyBase,
    goalM: raceGoalBonus,
    signingBonus,
    weeklyBase,
    raceGoalBonus,
    seasonTotal,
    signingText: '$' + signingBonus.toFixed(2) + 'M',
    weeklyText: '+$' + Math.round(weeklyBase * 1000) + 'k/wk',
    goalText: '+$' + Math.round(raceGoalBonus * 1000) + 'k/race'
  };
}

export function computeSponsorEconomy(teamId, activeSponsorIds = [], boardIds=activeSponsorIds) {
  const pickedIds=sponsorPair(teamId,activeSponsorIds,boardIds);
  const board=sponsorsOfTeam(teamId,boardIds);
  let signingCashM=0,weeklyIncomeM=0,goalPerRaceM=0;
  for(const sp of board){
    const bk=sponsorBreakdown(sp,pickedIds.includes(sp.id));
    signingCashM+=bk.signingM;
    weeklyIncomeM+=bk.weeklyM;
    goalPerRaceM+=bk.goalM;
  }

  signingCashM = +signingCashM.toFixed(2);
  weeklyIncomeM = +weeklyIncomeM.toFixed(3);
  goalPerRaceM = +goalPerRaceM.toFixed(3);
  const totalContractM = +(signingCashM + weeklyIncomeM * SPONSOR_WEEKS + goalPerRaceM * 22).toFixed(2);

  return {
    signingCashM,
    weeklyIncomeM,
    weeklyIncomeK: Math.round(weeklyIncomeM * 1000),
    goalPerRaceM,
    goalPerRaceK: Math.round(goalPerRaceM * 1000),
    totalContractM
  };
}

export const totalSponsorValue = (teamId='porsche', activeSponsorIds) =>
  computeSponsorEconomy(teamId,activeSponsorIds).totalContractM;

// PU suppliers.
// Under the $213M F1 Cost Cap, Works teams pay their In-House Works PU R&D & Dyno Cap Allocation (`worksCost`),
// while Customer teams pay the Customer Supply Contract (`cost`).
export const PU_SUPPLIERS = [
  { id: 'mercedes',    name: 'Mercedes-AMG',         performance: 94, durability: 92, cost: 4.1, worksCost: 3.8, logo: 'assets/logos/team-mercedes.svg' },
  { id: 'ferrari',     name: 'Ferrari',              performance: 92, durability: 90, cost: 3.8, worksCost: 3.6, logo: 'assets/logos/team-ferrari.svg' },
  { id: 'redbullford', name: 'Red Bull Powertrains', performance: 90, durability: 87, cost: 3.4, worksCost: 3.3, logo: LOGO_DATA.puRedbull },
  { id: 'audi',        name: 'Audi',                 performance: 85, durability: 78, cost: 2.6, worksCost: 2.8, logo: 'assets/logos/team-audi.svg' },
  { id: 'honda',       name: 'Honda (Aston Martin)', performance: 84, durability: 76, cost: 2.1, worksCost: 2.4, logo: LOGO_DATA.honda },
  { id: 'porsche',     name: 'Porsche (Works)',      performance: 82, durability: 74, cost: 3.0, worksCost: 3.0, logo: LOGO_DATA.porsche },
  ...EXTRA_ENGINES
];
export const puById = id => PU_SUPPLIERS.find(p => p.id === id);

export function puContractCost(team, pu) {
  if (!team || !pu) return 0;
  return team.works ? +(pu.worksCost ?? pu.cost ?? 3.0) : +pu.cost;
}

// Owner backgrounds (F1 25 creation funnel — screen-read facts).
export const OWNER_BACKGROUNDS = [
  { id: 'peoples-manager', name: "People's Manager", perk: '+10% facility improvement speed' },
  { id: 'head-engineer',   name: 'Head Engineer',    perk: '+10% weekly RP generation' },
  { id: 'cfo',             name: 'CFO',              perk: '+10% weekly cash income' }
];
