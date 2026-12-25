#!/usr/bin/env node
/**
 * Zero-Token Official HK Family Event + Aggregator Radar Monitor (v2)
 * Part of the gokids-event-scout Skill pipeline.
 *
 * Scans:
 *  1. Official HK malls, cultural landmarks, parks & museums (HTML pages)
 *  2. Aggregator radars (Playwhat XML sitemap, Timable Family category)
 *
 * Filters out non-family promo noise (credit cards, beauty auctions, tenant coupons),
 * diffs against official-watch-state.json & events-data.json,
 * and writes a concise 待查新變動.md so any AI scout spends tokens ONLY on real new leads.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_PATH = path.join(__dirname, 'official-watch-state.json');
const REPORT_PATH = path.join(__dirname, '待查新變動.md');
const DATA_PATH = path.join(__dirname, 'events-data.json');
const AUTO_RADAR_PATH = path.join(__dirname, 'auto-radar-sources.json');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// Filter out mall retail/credit-card/beauty noise so AI scout only sees real family leads.
const NOISE_RE = /(美妝|點數拍賣|印花賞|餐飲賞|迎新禮券|禮券包|AlipayHK|Mastercard|Citi|Visa|UnionPay|住戶優惠|住戶專享|泊車獎賞|午市泊車|消費獎賞|會員賞|大抽獎|立減高達|粵車南下|coupon|beauty\s*world|beauty\s*me|rebate|cashback|credit\s*card|wedding|婚宴|婚紗)/i;
const SIGNAL_RE = /(event|promo|happen|what|xmas|christmas|kid|child|family|market|workshop|camp|aqua|carnival|exhibit|museum|open.?day|heritage|expo|fair|toy|baby|book|市集|聖誕|冬日|新年|親子|兒童|小朋友|見面|工作坊|展|嘉年華|同樂|露營|探索|導賞|體驗|農莊|科學|太空|巴士|海洋|樂園|開放日|古蹟|書展|玩具|嬰|博覽|BB展)/i;

const WATCH_SOURCES = [
  // --- New / Major Family Landmarks & Parks (Previously Blind Spots!) ---
  { id: 'goparksaisha', tier: 'official', kind: 'html', name: '西沙 GO PARK / GO PARK Aqua', url: 'https://www.goparksaisha.hk/tc/happenings/' },
  { id: 'thewai', tier: 'official', kind: 'html', name: '圍方 The Wai', url: 'https://www.thewaimall.com/tch/promotions/' },
  { id: 'k11musea', tier: 'official', kind: 'html', name: 'K11 MUSEA', url: 'https://www.k11musea.com/zh-hk/happenings/' },
  { id: 'np360', tier: 'official', kind: 'html', name: '昂坪 360 Ngong Ping 360', url: 'https://www.np360.com.hk/tc/' },
  { id: 'noahsark', tier: 'official', kind: 'html', name: '香港馬灣公園挪亞方舟', url: 'https://www.noahsark.com.hk/tra/' },
  { id: 'wetland', tier: 'official', kind: 'html', name: '香港濕地公園', url: 'https://www.wetlandpark.gov.hk/tc/' },
  { id: 'lcsd_cpo', tier: 'official', kind: 'html', name: '康文署文化節目組（親子節目）', url: 'https://www.lcsd.gov.hk/tc/cpo/index.html' },
  { id: 'lcsd_tktorc', tier: 'official', kind: 'html', name: '康文署曹公潭戶外康樂中心（觀星營／特別主題營）', url: 'https://www.lcsd.gov.hk/tc/camp/p_tktorc.html' },
  { id: 'lcsd_lymp', tier: 'official', kind: 'html', name: '康文署鯉魚門公園（古蹟遊／園藝營／匹克球／單輪車特別主題營）', url: 'https://www.lcsd.gov.hk/tc/camp/p_lymp.html' },
  { id: 'lcsd_lmhv', tier: 'official', kind: 'html', name: '康文署麥理浩夫人度假村（地質公園萬宜遊／觀星特別主題營）', url: 'https://www.lcsd.gov.hk/tc/camp/p_lmhv.html' },
  { id: 'lcsd_skorc', tier: 'official', kind: 'html', name: '康文署西貢戶外康樂中心（「綠」在園圃／大自然探索行特別主題營）', url: 'https://www.lcsd.gov.hk/tc/camp/p_skorc.html' },
  { id: 'hkspace', tier: 'official', kind: 'html', name: '香港太空館（特備親子活動／觀星派對）', url: 'https://hk.space.museum/tc/web/spm/activities/SpecialProgramme.html' },
  { id: 'hkspace_shows', tier: 'official', kind: 'html', name: '香港太空館（天象廳球幕電影）', url: 'https://hk.space.museum/en/web/spm/shows.html' },
  { id: 'hkhistory', tier: 'official', kind: 'html', name: '香港歷史博物館（公眾活動及免費親子工作坊）', url: 'https://hk.history.museum/tc/web/mh/activities/public-programme-main.html' },
  { id: 'hkheritage_kids', tier: 'official', kind: 'html', name: '香港文化博物館（兒童探知館及親子工作坊）', url: 'https://hk.heritage.museum/tc/exhibitions/childrens_discovery.html' },
  { id: 'hkrailway', tier: 'official', kind: 'html', name: '香港鐵路博物館（大埔古蹟火車／開放日）', url: 'https://hk.heritage.museum/tc/branch_museum/railway.html' },
  { id: 'hkmaritime', tier: 'official', kind: 'html', name: '香港海事博物館（中環 8 號碼頭／週末船橋模擬駕駛）', url: 'https://www.hkmaritimemuseum.org/whats-on' },
  { id: 'hkmoa', tier: 'official', kind: 'html', name: '香港藝術館（專題展及免費活動）', url: 'https://hk.art.museum/tc/web/ma/exhibitions-and-events/live-hong-kong-art-exhibition.html' },
  { id: 'hkteaware', tier: 'official', kind: 'html', name: '茶具文物館（香港公園茶藝示範／展覽）', url: 'https://hk.art.museum/tc/web/ma/tea-for-all.html' },
  { id: 'h2ope_centre', tier: 'official', kind: 'html', name: '水務署水知園 H2OPE Centre（天水圍免費互動展／工作坊）', url: 'https://www.h2opecentre.gov.hk/tc/home/index.html' },
  { id: 'hkpl_events', tier: 'official', kind: 'html', name: '香港公共圖書館（全港免費兒童故事時間及工作坊）', url: 'https://www.hkpl.gov.hk/tc/extension-activities/all-events/this-week' },
  { id: 'hkpl_talks_workshops', tier: 'official', kind: 'html', name: '香港公共圖書館（全港免費親子講座及手作／規劃工作坊）', url: 'https://www.hkpl.gov.hk/tc/extension-activities/event-category/23433/talks-and-workshop' },
  { id: 'hkpl_it_activities', tier: 'official', kind: 'html', name: '香港公共圖書館（全港免費 STEM／AI／資訊科技工作坊）', url: 'https://www.hkpl.gov.hk/tc/extension-activities/event-category/23416/it-activities' },
  { id: 'hkpl_highlights', tier: 'official', kind: 'html', name: '香港公共圖書館（本月推介親子及專題活動系列）', url: 'https://www.hkpl.gov.hk/tc/extension-activities/highlights/this-month' },
  { id: 'science', tier: 'official', kind: 'html', name: '香港科學館（兒童天地）', url: 'https://hk.science.museum/tc/web/scm/exhibition/cg.html' },
  { id: 'science_bg_ws', tier: 'official', kind: 'html', name: '香港科學館（生物多樣性工作坊）', url: 'https://hk.science.museum/tc/web/scm/event/bg_workshop.html' },
  { id: 'science_esg_ws', tier: 'official', kind: 'html', name: '香港科學館（地球科學工作坊）', url: 'https://hk.science.museum/tc/web/scm/event/esg_workshop.html' },
  { id: 'science_pg_ws', tier: 'official', kind: 'html', name: '香港科學館（古生物工作坊）', url: 'https://hk.science.museum/tc/web/scm/event/pg_workshop.html' },
  { id: 'science_sfe2027', tier: 'official', kind: 'html', name: '香港科學館 × 香港科技大學（全民科學 2027 AI／VR／海洋工作坊）', url: 'https://hk.science.museum/tc/web/scm/event/scienceforeveryone2027.html' },
  { id: 'afcd', tier: 'official', kind: 'html', name: '漁護署郊野公園活動', url: 'https://www.afcd.gov.hk/tc_chi/country/cou_vis/cou_vis_cou/cou_vis_cou_wha/cou_vis_cou_wha.html' },
  { id: 'afcd_marine', tier: 'official', kind: 'html', name: '漁護署海岸公園最新消息（免費海上觀豚／珊瑚導賞團）', url: 'https://www.afcd.gov.hk/tc_chi/country/cou_vis/cou_vis_mar/cou_vis_mar_wha/cou_vis_mar_wha.html' },
  { id: 'kfbg', tier: 'official', kind: 'html', name: '嘉道理農場暨植物園（農莊／自然工作坊）', url: 'https://www.kfbg.org/tc/events/' },
  { id: 'producegreen', tier: 'official', kind: 'html', name: '綠田園基金（有機農莊／自然教育）', url: 'https://www.producegreen.org.hk/' },
  { id: 'legoland', tier: 'official', kind: 'html', name: '香港樂高探索中心 LEGOLAND', url: 'https://www.legolanddiscoverycentre.com/hong-kong/' },
  { id: 'monopolydreams', tier: 'official', kind: 'html', name: '大富翁夢想世界 Monopoly Dreams', url: 'https://www.monopolydreams.com/hk' },
  { id: 'oi_apo', tier: 'official', kind: 'html', name: '油街實現 Oi!（康文署免費藝術空間）', url: 'https://www.apo.hk/tc/web/apo/oi_projects_and_programmes.html' },
  { id: 'hkpm_events', tier: 'official', kind: 'html', name: '香港故宮文化博物館（賽馬會家庭日／活動）', url: 'https://www.hkpm.org.hk/tc/event' },
  { id: 'hkfyg_organicfarm', tier: 'official', kind: 'html', name: '青協賽馬會有機農莊', url: 'https://www.organicfarm.hk/zh-hant/pages/farm-tour' },
  { id: 'ymca_wkscamp', tier: 'official', kind: 'html', name: 'YMCA 烏溪沙青年新村', url: 'https://wkscamp.ymca.org.hk/' },
  { id: 'ymca_beacon', tier: 'official', kind: 'html', name: 'YMCA 港青耀信 The Beacon（長沙灣兒童／親子工作坊及冬日營）', url: 'https://thebeacon.ymcahk.org.hk/events/' },
  { id: 'bgca_fans', tier: 'official', kind: 'html', name: '香港小童群益會 BGCA Fans（全港青少年綜合服務中心親子活動）', url: 'https://fans.bgca.org.hk/search?tab=activity&tag=%E8%81%96%E8%AA%95%E7%AF%80' },
  { id: 'hkphab_news', tier: 'official', kind: 'html', name: '香港傷健協會 HKPHAB（共融節／傷健慈善行／中心季度活動通訊）', url: 'https://hkphab.org.hk/archives/category/what-s-news-ch/latest-news-ch' },
  { id: 'hkphab_camp', tier: 'official', kind: 'html', name: '香港傷健協會 賽馬會傷健營（薄扶林共融營舍／開放日）', url: 'https://hkphab.org.hk/jockey-club-phab-camp-ch?post=1332' },
  { id: 'lionsrun_hk', tier: 'official', kind: 'html', name: '國際獅子會 × 香港傷健共融網絡（獅子會愛心慈善跑暨傷健共融嘉年華）', url: 'https://lionsrun.org/tc/' },
  { id: 'hkcs_pario', tier: 'official', kind: 'html', name: '香港基督教服務處 Pario 兒童・親職教育中心（蒙特梭利／親子工作坊）', url: 'https://www.parioed.com/' },
  { id: 'ywca_clle', tier: 'official', kind: 'html', name: '香港基督教女青年會 YWCA CLLE（女青活學中心兒童日營／工作坊）', url: 'https://clle.ywca.org.hk/' },
  { id: 'guidepost_camps', tier: 'official', kind: 'html', name: 'Guidepost Montessori HK 世紀蒙特梭利（季節營／STEAM 冬日營）', url: 'https://guidepostmontessori.hk/seasonal-camps/winter-camp/' },
  { id: 'guidepost_events', tier: 'official', kind: 'html', name: 'Guidepost Montessori HK 世紀蒙特梭利（免費幼兒互動體驗班／開放日）', url: 'https://guidepostmontessori.hk/events/' },
  { id: 'ims_montessori', tier: 'official', kind: 'html', name: '香港國際蒙特梭利學校 IMS（雙語蒙特梭利親子體驗班／開放日）', url: 'https://www.ims.edu.hk/en/events' },
  { id: 'hkfyg_easymember', tier: 'official', kind: 'html', name: '香港青年協會 HKFYG 青年空間 EasyMember（全港兒童放電營／工作坊）', url: 'https://easymember.hk/' },
  { id: 'saddleback_kids', tier: 'official', kind: 'html', name: '馬鞍峰香港教會 Saddleback Kids（每週日 0–12 歲免費兒童主日學）', url: 'https://www.saddlebackhk.info/our-communities/saddleback-kids-(sk)' },
  { id: 'newlife_hk', tier: 'official', kind: 'html', name: 'New Life Church HK（油麻地／佐敦西貢街社區嘉年華）', url: 'https://www.newlifechurchhk.com/' },
  { id: 'watermark_events', tier: 'official', kind: 'html', name: 'Watermark Community Church（黃竹坑聖誕市集／家庭活動）', url: 'https://www.watermarkchurch.hk/events/' },
  { id: 'christchurch_kt', tier: 'official', kind: 'html', name: '九龍塘基督堂 Christ Church（聖嬰劇／Christingle 家庭節慶）', url: 'https://www.christchurch.hk/events' },
  { id: 'networkj_hk', tier: 'official', kind: 'html', name: '飛躍網絡國際 Network J（香港大型福音文創市集／親子活動）', url: 'https://www.networkj.org/' },
  { id: 'cmda_music', tier: 'official', kind: 'html', name: 'CMDA 基督教音樂發展聯盟（全港基督教音樂會／敬拜活動目錄）', url: 'https://cmda.asia/activities' },
  { id: 'onecircle_worship', tier: 'official', kind: 'html', name: '同心圓敬拜福音平台（全港音樂佈道會／兒童合唱團活動）', url: 'https://www.onecircle.org.hk/' },
  { id: 'plk_fund', tier: 'official', kind: 'html', name: '保良局社區及慈善活動', url: 'https://www.poleungkuk.org.hk/support-us/fund-raising-activities' },
  { id: 'hkforest', tier: 'official', kind: 'html', name: 'HK Forest Adventures（大水坑森林學校）', url: 'https://www.hkforestadventures.com/' },
  { id: 'fungyuen', tier: 'official', kind: 'html', name: '大埔鳳園蝴蝶保育區（環保協進會）', url: 'https://www.fungyuen.org/monthlybf' },
  { id: 'hkbws', tier: 'official', kind: 'html', name: '香港觀鳥會 HKBWS（魚塘／自然教育）', url: 'https://cms.hkbws.org.hk/cms/fishpond-biennial-event-2027' },
  { id: 'playright', tier: 'official', kind: 'html', name: '智樂兒童遊樂協會 Playright', url: 'https://www.playright.org.hk/%E6%9C%80%E6%96%B0%E6%B6%88%E6%81%AF/' },

  // --- HK Revitalised Historic Buildings & Heritage Open Days ---
  { id: 'yha_events', tier: 'official', kind: 'html', name: 'YHA 美荷樓青年旅舍（開放日／文化活動）', url: 'https://www.yha.org.hk/zh/news-events/latest-events/' },
  { id: 'pokfulamfarm', tier: 'official', kind: 'html', name: '薄鳧林牧場 The Pokfulam Farm（古蹟／親子工作坊）', url: 'https://www.pokfulamfarm.org.hk/zh/happenings' },
  { id: 'greenhub', tier: 'official', kind: 'html', name: '大埔綠匯學苑（舊大埔警署開放日／市集）', url: 'https://www.greenhub.hk/tc/events-and-programmes/all' },
  { id: 'vivabluehouse', tier: 'official', kind: 'html', name: '灣仔 We 嘩藍屋（古蹟導賞／社區活動）', url: 'https://vivabluehouse.hk/tc/' },
  { id: 'jccac', tier: 'official', kind: 'html', name: '石硤尾 JCCAC 賽馬會創意藝術中心（手作市集／工作坊）', url: 'https://www.jccac.org.hk/?a=group&id=b_2' },
  { id: 'openhousehk', tier: 'official', kind: 'html', name: '打開香港 Open House Hong Kong（建築開放日）', url: 'https://www.openhousehk.org/' },
  { id: 'ccsg_hku', tier: 'official', kind: 'html', name: '港大公民社會與治理研究中心（森活節／梅子林／荔枝窩鄉村活動）', url: 'https://ccsg.hku.hk/zh-hk/' },

  // --- HK Countryside Conservation & Eco-Nature Peer NGOs ---
  { id: 'cco_events', tier: 'official', kind: 'html', name: '鄉郊保育辦公室 CCO（受資助鄉郊保育村落活動日程）', url: 'https://cco.gov.hk/tc/event-calendar/ccfs-event' },
  { id: 'wwf_centres', tier: 'official', kind: 'html', name: 'WWF 世界自然基金會香港分會（米埔／海下灣生態導賞）', url: 'https://www.wwf.org.hk/join-events/visitor_centres/' },
  { id: 'greenpower', tier: 'official', kind: 'html', name: '綠色力量 Green Power（環島行／沙羅洞／生態導賞）', url: 'https://www.greenpower.org.hk/' },
  { id: 'cahk_events', tier: 'official', kind: 'html', name: '長春社 CAHK（塱原／城鄉共生／生態保育活動）', url: 'https://www.cahk.org.hk/zh-hant/events/' },
  { id: 'owlhk', tier: 'official', kind: 'html', name: '香港戶外生態教育協會 OWLHK（Linktree 公眾生態／親子活動）', url: 'https://linktr.ee/owlhk' },
  { id: 'yioeco', tier: 'official', kind: 'html', name: '大嶼山二澳野 YIOECO（二澳生態慢活節／稻田親子活動）', url: 'https://www.yioeco.com/' },
  { id: 'hkcountryside', tier: 'official', kind: 'html', name: '香港鄉郊基金（荔枝窩／鄉郊保育體驗）', url: 'https://www.hkcountryside.org/' },
  { id: 'yimtintsai', tier: 'official', kind: 'html', name: '西貢鹽田梓鹽光保育中心（海鹽工作坊／生態導賞）', url: 'https://yimtintsai.com/zh/workshop/' },

  // --- HK Family Farms, Woodwork/BBQ Camps & Museum Family Drop-in Workshops ---
  { id: 'oikosfarm', tier: 'official', kind: 'html', name: '沙田田舍 OIKOS Farmhouse（城市農莊／Sensory Play／童創派對）', url: 'https://www.oikosfarm.com/products' },
  { id: 'pmq_events', tier: 'official', kind: 'html', name: '中環 PMQ 元創方（繪本館 START FROM HERE／親子設計工作坊）', url: 'https://www.pmq.org.hk/happenings/' },
  { id: 'paralacabana', tier: 'official', kind: 'html', name: '大埔林村 Para La Cabaña（親子木工／燒雞／農莊體驗）', url: 'https://paralacabana.com/' },
  { id: 'ktcc_farm', tier: 'official', kind: 'html', name: '元朗錦田鄉村俱樂部（免費入場農莊／士多啤梨／花海）', url: 'https://www.yl.hk/ktcc/' },
  { id: 'bunnywonderland', tier: 'official', kind: 'html', name: '元朗八鄉小白兔音樂農莊（小動物／大草地／手作坊）', url: 'https://www.bunnywonderland.com/' },
  { id: 'mplus_events', tier: 'official', kind: 'html', name: '西九 M+ 博物館（家庭日／親子隨玩現場免費工作坊）', url: 'https://www.mplus.org.hk/tc/events/' },
  { id: 'chat_mill6', tier: 'official', kind: 'html', name: '荃灣南豐紗廠 CHAT 六廠（紡織藝術親子工作坊）', url: 'https://www.mill6chat.org/zh-hant/whats-on/' },
  { id: 'handson_hk', tier: 'official', kind: 'html', name: '牽手香港 HandsOn HK（親子社區義工／惜食服務）', url: 'https://handsonhongkong.org/' },

  // --- Car-Free Communities & Outlying Islands (Discovery Bay, Ma Wan 1868, Cheung Chau Saiyuen) ---
  { id: 'visit_db', tier: 'official', kind: 'html', name: '愉景灣 Visit Discovery Bay（冬日慶典／沙灘／市集）', url: 'https://www.visitdiscoverybay.com/tc/whats-hot/' },
  { id: 'db_icerink', tier: 'official', kind: 'html', name: '愉景灣溜冰場 DB Ice Rink（冰上匯演／公眾溜冰）', url: 'https://www.dbicerink.com/en/events/' },
  { id: 'mawan_1868', tier: 'official', kind: 'html', name: '馬灣1868（點亮馬灣／海島文創市集／工作坊）', url: 'https://www.mawan1868.com/happenings/' },
  { id: 'saiyuen_cc', tier: 'official', kind: 'html', name: '長洲西園 Saiyuen（戶外親子日營／豪華露營）', url: 'https://www.saiyuen.com/zh-hk/Group/Family-Wild-Fun-Day-Camp' },

  // --- Major HK Kids / Baby / Toy / Book Expos (HKCEC & AsiaWorld-Expo) ---
  { id: 'hkcec_events', tier: 'official', kind: 'html', name: '香港會議展覽中心 HKCEC（公眾 BB 展／玩具展／美食節）', url: 'https://www.hkcec.com/zh/%E6%9C%80%E6%96%B0%E6%B4%BB%E5%8B%95' },
  { id: 'awe_events', tier: 'official', kind: 'html', name: '亞洲國際博覽館 AWE（兒童書展／親子用品展）', url: 'https://www.asiaworld-expo.com/zh-tc/whats-on/upcoming-events/' },
  { id: 'childrensbookfair', tier: 'official', kind: 'html', name: '香港兒童書展暨超級親子用品展官網', url: 'https://www.childrensbookfair.com.hk/' },

  // --- Major HK Malls ---
  { id: 'onenorth', tier: 'official', kind: 'html', name: '元朗朗壹廣場 One North', url: 'https://www.onenorth.com.hk/tc/whats-on/happenings/' },
  { id: 'goldcoast', tier: 'official', kind: 'html', name: '屯門黃金海岸商場', url: 'https://www.goldcoastpiazza.com.hk/tc/' },
  { id: 'moko', tier: 'official', kind: 'html', name: '旺角 MOKO 新世紀廣場', url: 'https://www.moko.com.hk/zh-hk/happenings/' },
  { id: 'megabox', tier: 'official', kind: 'html', name: '九龍灣 MegaBox', url: 'https://www.megabox.com.hk/tc/happening/' },
  { id: 'newtownplaza', tier: 'official', kind: 'html', name: '沙田新城市廣場', url: 'https://www.newtownplaza.com.hk/tc/happenings/' },
  { id: 'leegardens', tier: 'official', kind: 'html', name: '銅鑼灣利園區 Lee Gardens', url: 'https://www.leegardens.com.hk/happenings?lang=zh-HK' },
  { id: 'maritime', tier: 'official', kind: 'html', name: '青衣城 Maritime Square', url: 'https://www.maritimesquare.com/tch/promotions/' },
  { id: 'tmtp', tier: 'official', kind: 'html', name: '屯門市廣場 tmtplaza', url: 'https://www.tmtp.com.hk/tc/Promotion' },
  { id: 'ninamall', tier: 'official', kind: 'html', name: '如心廣場 NINA MALL', url: 'https://www.ninamall.com.hk/happening/' },
  { id: 'dpark', tier: 'official', kind: 'html', name: 'D·PARK 愉景新城', url: 'https://www.dpark.com.hk/tc/' },
  { id: 'tsuenwanplaza', tier: 'official', kind: 'html', name: '荃灣廣場', url: 'https://www.tsuenwanplaza.com.hk/' },
  { id: 'citywalk', tier: 'official', kind: 'html', name: '荃新天地 Citywalk', url: 'https://www.citywalk.com.hk/tc/' },
  { id: 'festivalwalk', tier: 'official', kind: 'html', name: '又一城 Festival Walk', url: 'https://www.festivalwalk.com.hk/zh-hk/happenings/' },
  { id: 'langham', tier: 'official', kind: 'html', name: '朗豪坊 Langham Place', url: 'https://www.langhamplace.com.hk/shopping' },
  { id: 'olympian', tier: 'official', kind: 'html', name: '奧海城 Olympian City', url: 'https://www.olympiancity.com.hk/tc/' },
  { id: 'airside', tier: 'official', kind: 'html', name: '啟德 AIRSIDE', url: 'https://www.airside.com.hk/zh-hk/happenings' },
  { id: 'popcorn', tier: 'official', kind: 'html', name: '將軍澳 PopCorn', url: 'https://www.popcorntko.com.hk/tch/promotions/' },
  { id: 'telford', tier: 'official', kind: 'html', name: '德福廣場 Telford Plaza', url: 'https://www.telford-plaza.com/tch/promotions/' },
  { id: 'plazahollywood', tier: 'official', kind: 'html', name: '荷里活廣場', url: 'https://www.plazahollywood.com.hk/tc/whats-on-tc/' },
  { id: 'yoho', tier: 'official', kind: 'html', name: 'YOHO MALL', url: 'https://www.yohomall.hk/zh-hk/events' },
  { id: 'k11', tier: 'official', kind: 'html', name: 'K11 Art Mall', url: 'https://hk.k11.com/zh-hk/happenings/' },
  { id: 'harbourcity', tier: 'official', kind: 'html', name: '海港城 Harbour City', url: 'https://www.harbourcity.com.hk/tc/happening/' },
  { id: 'pacificplace', tier: 'official', kind: 'html', name: '太古廣場 Pacific Place', url: 'https://www.pacificplace.com.hk/zh-hk/entertainment/happenings' },
  { id: 'cityplaza', tier: 'official', kind: 'html', name: '太古城中心 Cityplaza', url: 'https://www.cityplaza.com/zh-hk/' },
  { id: 'harbournorth', tier: 'official', kind: 'html', name: '北角匯 Harbour North', url: 'https://www.harbournorth.com.hk/zh/happenings-tc/' },
  { id: 'fortunemalls', tier: 'official', kind: 'html', name: '置富 Malls (+WOO 嘉湖等)', url: 'https://www.fortunemalls.com.hk/tc/events/' },
  { id: 'eastpointcity', tier: 'official', kind: 'html', name: '將軍澳東港城 East Point City', url: 'https://www.eastpointcity.com.hk/shk_promotion/' },
  { id: 'metroplaza', tier: 'official', kind: 'html', name: '葵芳新都會廣場 Metroplaza', url: 'https://www.metroplaza.com.hk/tc/happenings/' },
  { id: 'horsebackarchery', tier: 'official', kind: 'html', name: '中國香港騎射總會（騎馬射箭親子訓練營）', url: 'https://horsebackarchery.org.hk/' },
  { id: 'had_tsuenwan', tier: 'official', kind: 'html', name: '民政事務總署 荃灣區活動頁（防火應急教育日／同樂日）', url: 'https://www.had.gov.hk/tc/18_districts/my_map_16_activities.htm' },
  { id: 'had_north', tier: 'official', kind: 'html', name: '民政事務總署 北區活動頁（花鳥蟲魚展／社區嘉年華）', url: 'https://www.had.gov.hk/tc/18_districts/my_map_11_activities.htm' },
  { id: 'elchk_gyc', tier: 'official', kind: 'html', name: '馬鞍山鞍山探索館（基督教香港信義會恩青營・礦山生活節／露營）', url: 'https://gycgo.elchk.org.hk/event' },
  { id: 'hkicf', tier: 'official', kind: 'html', name: '香港校際合唱節 HKICF（兒童及學校合唱音樂會）', url: 'https://hkicf.com/zh/events/' },
  { id: 'elements', tier: 'official', kind: 'html', name: '九龍站 ELEMENTS 圓方推廣活動', url: 'https://www.elementshk.com/tch/elements/promotions' },

  // --- Aggregator & HK Parenting Media Radars (0-Token, NO IG Login Required; Bot MUST verify official poster/page) ---
  { id: 'playwhat_radar', tier: 'radar', kind: 'sitemap', name: 'Playwhat 活動線索雷達（須反查官網／單張核實）', url: 'https://playwhat.hk/sitemap.xml' },
  { id: 'timable_family', tier: 'radar', kind: 'html', name: 'Timable 親子活動線索雷達（須反查官網／單張核實）', url: 'https://timable.com/zh-hk/hk/events?cat=family' },
  { id: 'sundaykiss_radar', tier: 'radar', kind: 'html', name: 'SundayKiss 親子好去處（免登入媒體雷達）', url: 'https://www.sundaykiss.com/category/%E8%A6%AA%E5%AD%90%E5%A5%BD%E5%8E%BB%E8%99%95/' },
  { id: 'weekendhk_radar', tier: 'radar', kind: 'html', name: 'WeekendHK 新假期親子好去處（免登入媒體雷達）', url: 'https://www.weekendhk.com/tag/%E8%A6%AA%E5%AD%90%E5%A5%BD%E5%8E%BB%E8%99%95/' },
  { id: 'hk01_parenting', tier: 'radar', kind: 'html', name: 'HK01 親子頻道（免登入媒體雷達）', url: 'https://www.hk01.com/channel/310/%E8%A6%AA%E5%AD%90' },
  { id: 'hk01_space', tier: 'radar', kind: 'html', name: '01 空間（收費手作坊／親子體驗雷達）', url: 'https://space.hk01.com/' },
  { id: 'eventbrite_hk', tier: 'radar', kind: 'html', name: 'Eventbrite HK 親子教育活動雷達（只收單次特色／節日場）', url: 'https://www.eventbrite.hk/b/hong-kong-sar/family-and-education/' },
  { id: 'artmate_hk', tier: 'radar', kind: 'html', name: 'art-mate 香港演出／兒童劇場雷達', url: 'https://www.art-mate.net/' },
  { id: 'popticket_hk', tier: 'radar', kind: 'html', name: 'POPTICKET 撲飛香港親子工作坊／節慶雷達', url: 'https://www.popticket.hk/zh' },
  { id: 'wmoov_upcoming', tier: 'radar', kind: 'html', name: 'WMOOV 香港即將上映親子動畫電影雷達', url: 'https://wmoov.com/movie/upcoming' }
];

function loadJson(p, fallback) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return fallback;
  }
}

function extractHtmlSignals(html, baseUrl, isRadar) {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');

  const links = [];
  const seen = new Set();
  const aRe = /<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = aRe.exec(cleaned)) !== null) {
    const rawHref = m[1].trim();
    const label = m[2].replace(/<[^>]+>/g, ' ').replace(/&#\d+;|&amp;|&quot;|&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
    if (!label || label.length < 4 || label.length > 100) continue;
    if (NOISE_RE.test(`${rawHref} ${label}`)) continue;
    if (!isRadar && !SIGNAL_RE.test(`${rawHref} ${label}`)) continue;
    if (isRadar) {
      const isEventUrl = /\/event|\/events\/|\/\d{6,}\/|親子|聖誕|市集|嘉年華|彈床|火車|好去處/i.test(`${rawHref} ${label}`);
      if (!isEventUrl || /分享至|facebook|whatsapp|telegram|wechat|login|register|privacy/i.test(`${rawHref} ${label}`)) continue;
    }

    let fullUrl = '';
    try {
      fullUrl = new URL(rawHref, baseUrl).href;
    } catch {
      continue;
    }
    const key = `${label}::${fullUrl}`;
    if (!seen.has(key)) {
      seen.add(key);
      links.push({ label, url: fullUrl });
    }
  }

  const fingerprintSource = links.map((l) => `${l.label}|${l.url}`).sort().join('\n');
  const hash = crypto.createHash('sha1').update(fingerprintSource || cleaned.slice(0, 4000)).digest('hex').slice(0, 12);
  return { hash, links: links.slice(0, 35) };
}

function extractSitemapSignals(xml) {
  const links = [];
  const seen = new Set();
  const re = /<loc>([^<]+)<\/loc>/gi;
  let m;
  while ((m = re.exec(xml)) !== null) {
    const url = m[1].trim();
    // Focus on zh/events/<id> entries (dedupe /en/ duplicates)
    if (!/\/zh\/events\/[^/]+$/i.test(url)) continue;
    if (!seen.has(url)) {
      seen.add(url);
      const slug = url.split('/').pop();
      links.push({ label: `Playwhat event ${slug}`, url });
    }
  }
  const fingerprintSource = links.map((l) => l.url).sort().join('\n');
  const hash = crypto.createHash('sha1').update(fingerprintSource).digest('hex').slice(0, 12);
  // Keep up to 300 sitemap event URLs in state so only truly new event pages trigger a diff
  return { hash, links: links.slice(-300) };
}

async function checkSite(site) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch(site.url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': UA,
        Accept: site.kind === 'sitemap' ? 'application/xml,text/xml,*/*;q=0.8' : 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-HK,zh-TW;q=0.9,en;q=0.8'
      }
    });
    if (!res.ok) return { ...site, ok: false, status: res.status };
    const body = await res.text();
    const sig = site.kind === 'sitemap'
      ? extractSitemapSignals(body)
      : extractHtmlSignals(body, res.url || site.url, site.tier === 'radar');
    return { ...site, ok: true, hash: sig.hash, links: sig.links };
  } catch (err) {
    return { ...site, ok: false, error: err.name || 'fetch_error' };
  } finally {
    clearTimeout(t);
  }
}

async function main() {
  const prevState = loadJson(STATE_PATH, { checkedAt: null, sites: {} });
  const isBaseline = !prevState.checkedAt;
  const dataset = loadJson(DATA_PATH, { events: [] });
  const existingUrls = new Set(
    (dataset.events || []).flatMap((e) => (e.links || []).map((l) => l.url))
  );

  // Merge static WATCH_SOURCES + auto-discovered sources from Threads API (deduped by URL)
  const autoSources = loadJson(AUTO_RADAR_PATH, []);
  const seenSourceUrls = new Set(WATCH_SOURCES.map((s) => s.url));
  const allSources = [...WATCH_SOURCES];
  for (const s of Array.isArray(autoSources) ? autoSources : []) {
    if (s && s.id && s.url && !seenSourceUrls.has(s.url)) {
      seenSourceUrls.add(s.url);
      allSources.push(s);
    }
  }

  const results = await Promise.all(allSources.map(checkSite));
  const nextSites = { ...(prevState.sites || {}) };
  const changedOfficial = [];
  const changedRadar = [];
  let okCount = 0;

  for (const r of results) {
    if (!r.ok) continue;
    okCount++;
    const prev = prevState.sites && prevState.sites[r.id];
    const isNewSource = !prev;
    const prevLinkSet = new Set(((prev && prev.links) || []).map((l) => l.url));
    const newLinks = r.links.filter((l) => !prevLinkSet.has(l.url) && !existingUrls.has(l.url));

    if (!isBaseline && !isNewSource && prev.hash !== r.hash && newLinks.length > 0) {
      const entry = { name: r.name, url: r.url, newLinks: newLinks.slice(0, 10) };
      if (r.tier === 'radar') changedRadar.push(entry);
      else changedOfficial.push(entry);
    }
    nextSites[r.id] = {
      name: r.name,
      tier: r.tier,
      hash: r.hash,
      links: r.links,
      checkedAt: new Date().toISOString()
    };
  }

  const nowIso = new Date().toISOString();
  fs.writeFileSync(STATE_PATH, JSON.stringify({ checkedAt: nowIso, sites: nextSites }, null, 2), 'utf8');

  const totalChanged = changedOfficial.length + changedRadar.length;
  const lines = [
    '# 官方網站＋線索雷達 0-Token 變動監察報告',
    '',
    `- 檢查時間：${nowIso}`,
    `- 成功掃描：${okCount} / ${allSources.length} 個來源（固定 ${WATCH_SOURCES.length}＋Threads 自動發現 ${allSources.length - WATCH_SOURCES.length}）`,
    `- 發現新變動：${changedOfficial.length} 個官方源、${changedRadar.length} 個整合線索雷達`,
    ''
  ];

  if (isBaseline) {
    lines.push('首次建立基線完成。下次執行時只會列出「真正出現新活動連結」嘅來源，無變動時唔需要開 AI 重掃官網。');
  } else if (totalChanged === 0) {
    lines.push('今日未發現官方頁或雷達新增項目（新加入嘅監察源已自動建立基線）。若屬每週定期補底日，可按 `gokids-event-scout` Skill 執行 Google HK / Klook / IG 補底搜尋。');
  } else {
    if (changedOfficial.length > 0) {
      lines.push('## 一、官方網站新變動（高優先）', '');
      for (const c of changedOfficial) {
        lines.push(`### ${c.name}`);
        for (const l of c.newLinks) lines.push(`- [${l.label}](${l.url})`);
        lines.push('');
      }
    }
    if (changedRadar.length > 0) {
      lines.push('## 二、整合平台線索雷達（須反查主辦方官網／官方單張核實；收費項加 `收費活動` 標籤）', '');
      for (const c of changedRadar) {
        lines.push(`### ${c.name}`);
        for (const l of c.newLinks) lines.push(`- [${l.label}](${l.url})`);
        lines.push('');
      }
    }
  }

  fs.writeFileSync(REPORT_PATH, lines.join('\n') + '\n', 'utf8');
  console.log(`Official+Radar monitor: ${okCount}/${allSources.length} reachable (${allSources.length - WATCH_SOURCES.length} auto-discovered), ${changedOfficial.length} official + ${changedRadar.length} radar site(s) with new links.`);

  // Also run official Meta Threads Keyword Search API radar automatically when token is configured
  const skipThreads = process.argv.includes('--no-threads');
  const userThreadsEnv = path.join(process.env.USERPROFILE || process.env.HOME || '', '.gokids', 'threads.env');
  const localEnv = path.join(__dirname, '.env');
  if (!skipThreads && (fs.existsSync(userThreadsEnv) || fs.existsSync(localEnv))) {
    try {
      execFileSync(process.execPath, [path.join(__dirname, 'check-threads-api.mjs')], {
        cwd: __dirname,
        stdio: 'inherit',
        timeout: 60000
      });
    } catch (err) {
      console.warn(`[Official+Radar monitor] Threads API radar skipped/failed: ${err.message}`);
    }
  }
}

main();
