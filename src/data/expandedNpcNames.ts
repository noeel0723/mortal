import type { NamePool } from './npcNames.ts';

function pool(man: string, woman: string, surnames: string, nonbinary: string, nameOrder?: NamePool['nameOrder']): NamePool {
  return {
    man: man.split('|'), woman: woman.split('|'), surnames: surnames.split('|'), nonbinary: nonbinary.split('|'),
    ...(nameOrder && { nameOrder }),
  };
}

export const expandedNpcNames = {
  gb: pool(
    "Oliver|George|Arthur|Noah|Leo|Oscar|Harry|Alfie|Charlie|Freddie|Archie|Theo|Jack|Henry|Finley|Teddy|Thomas|William|Edward|James|Alexander|Jacob|Joshua|Hugo|Louis|Max|Reuben|Sebastian|Ellis|Jasper|Albie|Rory|Hamish|Angus|Callum|Finlay|Ewan|Iain|Alistair|Rhys|Dylan|Owen|Morgan|Gareth|Huw|Aled|Idris|Lewis|Kieran|Oisín|Patrick|Luke|Adam|Samuel",
    "Amelia|Olivia|Isla|Ava|Ivy|Freya|Poppy|Elsie|Daisy|Florence|Evie|Sienna|Matilda|Harriet|Imogen|Beatrice|Clara|Alice|Mabel|Rosie|Millie|Ada|Orla|Maisie|Niamh|Aoife|Eilidh|Skye|Iona|Ailsa|Morag|Catriona|Fiona|Siân|Cerys|Megan|Bethan|Rhiannon|Eleri|Ffion|Anwen|Seren|Lowri|Elin|Hannah|Sophie|Lucy|Charlotte|Celia|Nancy|Holly|Georgia|Eleanor|Mary-Jane",
    "Smith|Jones|Taylor|Brown|Williams|Wilson|Johnson|Davies|Robinson|Wright|Thompson|Evans|Walker|White|Roberts|Green|Hall|Clarke|Jackson|Wood|Harris|Edwards|Turner|Martin|Cooper|Morris|Ward|Hughes|Watson|Harrison|Baker|Young|Allen|King|Mitchell|Cook|Bailey|Parker|Miller|Collins|Shaw|Richardson|Graham|Cameron|Campbell|Fraser|MacDonald|McKenzie|Murray|Stewart|Sinclair|Douglas|Robertson|MacLeod|Bennett|Price|Griffiths|Rees|Lloyd|Vaughan|Pritchard|O’Neill|Gallagher|O’Connor|Atkinson",
    "Alex|Ash|Avery|Billie|Charlie|Ellis|Jamie|Jude|Morgan|Robin|Rowan|Sam",
  ),
  kr: pool(
    "Min-jun|Seo-jun|Do-yun|Ye-jun|Si-woo|Ha-jun|Ju-won|Ji-ho|Ji-hun|Jun-seo|Jun-woo|Hyun-woo|Geon-woo|Woo-jin|Min-jae|Eun-woo|Yun-woo|Yu-jun|Seon-woo|Si-yun|Tae-yang|Hae-jun|Jae-hyun|Jun-ho|Seung-hyun|Dong-hyun|Sang-hyun|Ji-hwan|Hyun-jun|Ji-wan|Tae-jun|Tae-hyun|Seung-woo|Min-su|Young-ho|Jung-ho|Hyeon-seok|Seung-min|Sang-woo|Jae-won|Jae-ho|Do-hyun|Tae-ho|Yun-seong|Geon-ho|Dong-wook|Sung-ho|Jun-hyuk|Hyun-bin|Seung-jun|Jin-woo|Jae-yun|Ho-jun|Won-jun",
    "Seo-yeon|Seo-yun|Ji-woo|Ha-yun|Ha-eun|Min-seo|Ji-yu|Ji-a|Ji-an|Soo-a|Seo-a|Seo-hyun|Soo-min|Ji-min|Ye-eun|Yu-na|Na-eun|Da-eun|Da-hye|Eun-seo|Eun-ji|Chae-won|Chae-eun|Ye-rin|Seo-hee|Min-ji|Su-jin|Ji-hye|Ji-hyun|Ye-jin|Hye-jin|Ga-eun|Ga-young|Bo-young|So-young|So-hee|Min-ah|Yun-seo|Yoo-jin|Seo-jin|Hye-won|Yeon-woo|Da-in|Na-yeon|Ye-seo|Hye-rin|Eun-bi|Soo-yeon|Yeon-hee|Chae-rin|Seung-ah|Yu-ri|So-yun|Jin-ah",
    "Kim|Lee|Park|Choi|Jeong|Kang|Cho|Yun|Jang|Lim|Han|Oh|Seo|Shin|Kwon|Hwang|An|Song|Ryu|Hong|Jeon|Go|Moon|Yang|Son|Bae|Baek|Heo|Nam|Sim|No|Ha|Kwak|Seong|Cha|Ju|Woo|Gu|Min|Jin|Ji|Eom|Chae|Won|Cheon|Bang|Gong|Hyeon|Ham|Byeon|Yeom|Yeo|Chu|Do|So|Seok|Seol|Ma|Gil|Pyo|Wi|Sa|Wang|Namgung|Hwangbo",
    "Ji-won|Su-hyeon|Hyeon-jin|Ha-neul|Da-on|Ji-yun|Jae-in|Si-on|Yeon-jae|Jeong-min|Yu-bin|Ha-rin", 'family-first',
  ),
  fr: pool(
    "Louis|Gabriel|Raphaël|Jules|Léo|Lucas|Adam|Arthur|Noé|Hugo|Gaspard|Maël|Sacha|Paul|Marius|Marceau|Émile|Éliott|Clément|Baptiste|Antoine|Étienne|Théo|Mathis|Maxime|Nathan|Ethan|Nolan|Romain|Corentin|Gabin|Valentin|Simon|Victor|Augustin|Ulysse|Nicolas|Thomas|Florian|Julien|Rémi|Damien|Loïc|Bastien|Jean-Baptiste|Jean-Luc|Pierre|Laurent|Aurélien|Yann|Morgan|Titouan|Mathieu|Amaury",
    "Emma|Louise|Jade|Ambre|Alice|Rose|Alba|Chloé|Léa|Léna|Julia|Juliette|Manon|Agathe|Camille|Inès|Zoé|Éloïse|Lucie|Lola|Clara|Jeanne|Lise|Margaux|Victoire|Adèle|Clémence|Maëlys|Anaïs|Émilie|Élise|Léonie|Apolline|Aurore|Pauline|Solène|Ariane|Céleste|Yasmine|Nina|Suzanne|Constance|Noémie|Romane|Amélie|Tiphaine|Salomé|Océane|Joséphine|Anne-Sophie|Marie-Lou|Anne-Marie|Maëlle|Fleur",
    "Martin|Bernard|Thomas|Petit|Robert|Richard|Durand|Dubois|Moreau|Laurent|Simon|Michel|Lefebvre|Leroy|Roux|David|Bertrand|Morel|Fournier|Girard|Bonnet|Dupont|Lambert|Fontaine|Rousseau|Vincent|Muller|Lefèvre|Faure|André|Mercier|Blanc|Guérin|Boyer|Garnier|Chevalier|François|Legrand|Gauthier|Garcia|Perrin|Robin|Clément|Morin|Nicolas|Henry|Roussel|Mathieu|Gautier|Masson|Marchand|Duval|Denis|Dumont|Marie|Lemaire|Noël|Ménard|Pichon|Barbier|Maillard|Lévêque|Léger|Delattre|Le Goff",
    "Camille|Sacha|Claude|Dominique|Alix|Ange|Andrea|Morgan|Yaël|Lou|Louison|Charlie",
  ),
  de: pool(
    "Paul|Leon|Noah|Elias|Emil|Felix|Finn|Henry|Theo|Ben|Luca|Jonas|Luis|Lukas|Liam|Anton|Karl|Oskar|Jakob|Maximilian|Max|Moritz|Fritz|Friedrich|August|Niklas|Nils|Hannes|Johannes|Johann|Jonathan|Julius|Jannik|Jannis|Erik|Lennard|Leopold|Linus|Mats|Mattis|Bastian|Sebastian|Fabian|Florian|Alexander|Matthias|Philipp|Simon|Tobias|Christoph|Daniel|David|Jan|Till",
    "Emilia|Emma|Hannah|Mia|Sophia|Sofia|Lina|Ella|Clara|Ida|Lia|Nele|Juna|Frieda|Greta|Leni|Mila|Lea|Lena|Luise|Marie|Marlene|Mathilda|Charlotte|Johanna|Elisa|Lotta|Lilli|Maja|Elena|Mira|Nora|Paula|Amelie|Theresa|Anna|Annalena|Anne-Sophie|Lisa-Marie|Antonia|Verena|Franziska|Katharina|Julia|Laura|Lisa|Vanessa|Jasmin|Merle|Svea|Fenja|Annika|Tabea|Jette",
    "Müller|Schmidt|Schneider|Fischer|Weber|Meyer|Wagner|Becker|Schulz|Hoffmann|Schäfer|Koch|Bauer|Richter|Klein|Wolf|Schröder|Neumann|Schwarz|Zimmermann|Braun|Krüger|Hofmann|Hartmann|Lange|Schmitt|Werner|Schmitz|Krause|Meier|Lehmann|Schmid|Schulze|Maier|Köhler|Herrmann|König|Walter|Mayer|Huber|Kaiser|Fuchs|Peters|Lang|Scholz|Möller|Weiß|Jung|Hahn|Vogel|Roth|Günther|Frank|Albrecht|Winkler|Berger|Schuster|Lorenz|Ludwig|Heinrich|Otto|Seidel|Förster|Böhm|Krämer",
    "Alex|Kim|Kai|Robin|Sascha|Toni|Jona|Charlie|Mika|Noa|Luca|Janne",
  ),
  it: pool(
    "Leonardo|Francesco|Alessandro|Lorenzo|Mattia|Tommaso|Gabriele|Andrea|Riccardo|Edoardo|Matteo|Giuseppe|Antonio|Federico|Marco|Niccolò|Nicolò|Pietro|Giovanni|Luca|Davide|Simone|Michele|Stefano|Roberto|Paolo|Mario|Sergio|Enrico|Carlo|Giorgio|Filippo|Emanuele|Alberto|Elia|Giacomo|Giulio|Vittorio|Valerio|Emiliano|Mauro|Massimo|Silvio|Dario|Bruno|Claudio|Fabio|Fabrizio|Raffaele|Salvatore|Daniele|Alessio|Gianluca|Luigi",
    "Sofia|Aurora|Giulia|Ginevra|Vittoria|Beatrice|Alice|Ludovica|Emma|Matilde|Azzurra|Bianca|Camilla|Carolina|Caterina|Chiara|Eleonora|Elisa|Elisabetta|Emily|Eva|Francesca|Gaia|Gemma|Giorgia|Giovanna|Greta|Ilaria|Irene|Isabella|Laura|Letizia|Livia|Lucia|Maddalena|Marta|Martina|Margherita|Maria|Miriam|Nicole|Noemi|Olivia|Paola|Rebecca|Sara|Serena|Silvia|Stella|Valentina|Viola|Virginia|Alessia|Anna-Maria",
    "Rossi|Russo|Ferrari|Esposito|Bianchi|Romano|Colombo|Ricci|Marino|Greco|Bruno|Gallo|Conti|De Luca|Costa|Mancini|Giordano|Rizzo|Lombardi|Moretti|Barbieri|Fontana|Santoro|Mariani|Rinaldi|Caruso|Ferrara|Galli|Martini|Leone|Longo|Gentile|Martinelli|Vitale|Lombardo|Serra|Coppola|De Santis|D’Angelo|D’Amico|Marchetti|Parisi|Villa|Conte|Ferraro|Ferri|Fabbri|Bianco|Grasso|Valentini|Messina|Sala|De Angelis|Gatti|Pellegrini|Palumbo|Sanna|Farina|Rizzi|Monti|Benedetti|Bernardi|Donati|Rossetti|Caputo",
    "Andrea|Alex|Noa|Sasha|Gio|Eli|Dani|Vale|Nico|René|Sami|Luca",
  ),
  cn: pool(
    "Haoran|Zixuan|Yichen|Yuxuan|Yuhang|Yuze|Junxi|Minghao|Junjie|Zihan|Ruize|Tianyu|Jiayi|Jiahao|Zeyu|Haoyu|Zimo|Hongyi|Chenxi|Bowen|Zijie|Chenyu|Jingyu|Ruiming|Junjun|Yifan|Zhiyuan|Mingyu|Junhao|Weijie|Zhaoyu|Yunfei|Haotian|Yongjie|Bohao|Mingxuan|Yukun|Wenbo|Chengyu|Zhongyi|Xiaofeng|Pengfei|Zhenghao|Zhihao|Yongxin|Junming|Jianyu|Haojie|Zhiwei|Junfeng|Xingyu|Jianhao|Jianming|Wentai",
    "Zihan|Ziyi|Xinyi|Yutong|Yuxin|Yuexin|Kexin|Ruoxi|Yinuo|Jiayi|Shiyu|Shihan|Yuhan|Zixuan|Xinran|Siyu|Xiaowan|Xiaoyu|Yueyao|Wenxin|Meilin|Yaqi|Mengyao|Mengting|Jingyi|Jingwen|Jingxuan|Yingying|Yuxi|Yuqi|Jiaxin|Yuyan|Siqi|Sijia|Mingyue|Yueying|Lili|Jiajia|Xiaoxue|Ningxin|Yunxin|Yue|Xiaoli|Huixin|Ruolan|Zhilan|Yujie|Jiarui|Xiaohe|Xuefei|Zhiyu|Yating|Qianyu|Yueqi|Shuyue",
    "Wang|Li|Zhang|Liu|Chen|Yang|Huang|Zhao|Wu|Zhou|Xu|Sun|Ma|Zhu|Hu|Guo|He|Gao|Lin|Luo|Zheng|Liang|Xie|Song|Tang|Deng|Han|Feng|Cao|Peng|Zeng|Xiao|Tian|Dong|Pan|Yuan|Cai|Jiang|Yu|Du|Ye|Cheng|Su|Wei|Lu|Ding|Ren|Shen|Yao|Fu|Cui|Huangfu|Ouyang|Sima|Zhuge|Shangguan|Zhong|Tan|Mao|Qiu|Bai|Kong|Dai|Jin|Xiong|Wen|Xiang|Liao",
    "Yun|Yuchen|Xiaoyu|Chenxi|Shuyu|Jing|An|Zi'an|Ming|Yuan|Xin|Jiayi", 'family-first',
  ),
  au: pool(
    "Jack|Noah|Oliver|Leo|Theodore|Archie|Henry|Hudson|Charlie|William|Lucas|Thomas|Harrison|Hugo|Elijah|Max|Cooper|Archer|Levi|Mason|Angus|Lachlan|Flynn|Hamish|Riley|Jasper|Harvey|Oscar|Oscar-James|Felix|Sebastian|Liam|Finn|Asher|Heath|Kieran|Mitchell|Declan|Ned|Patrick|Nicholas|Daniel|Matthew|Josh|Connor|Jake|Luca|Isaac|Zachary|Benjamin|Hugh|Jesse|Callum|Adam|Jai",
    "Isla|Charlotte|Olivia|Amelia|Mia|Matilda|Grace|Willow|Ruby|Ava|Harper|Evelyn|Sienna|Sophie|Chloe|Lily|Hannah|Freya|Emily|Alice|Ivy|Hazel|Elsie|Mila|Violet|Zoe|Jessica|Piper|Indi|Skye|Abigail|Summer|Scarlett|Imogen|Frankie|Sadie|Billie|Poppy|Edie|Mackenzie|Gemma|Georgia|Phoebe|Molly|Annabelle|Eliza|Jasmine|Layla|Kiara|Tahlia|Sage|Madeleine|Alyssa|Tessa|Sophie-Rose",
    "Smith|Jones|Williams|Brown|Wilson|Taylor|Anderson|White|Johnson|Martin|Thompson|Nguyen|Young|Walker|Harris|Ryan|Kelly|Robinson|King|Hall|Lee|Wright|Davis|Green|Clark|Lewis|Baker|Hill|Mitchell|Campbell|Thomas|Roberts|Scott|Moore|Miller|Reid|Dawson|Marshall|Murray|Dixon|Cameron|Cunningham|Fitzgerald|O’Brien|Murphy|Walsh|Brennan|McDonald|McCarthy|Dwyer|Andrews|Bennett|Patterson|Turner|O’Connor|Watson|Foster|Clarke|Shaw|Morris|Price|Stewart|Richardson|Webb|Palmer",
    "Alex|Ari|Ashton|Charlie|Darcy|Frankie|Harley|Jackie|Kit|Quinn|Remy|Riley|Sam|Taylor",
  ),
};
