/**
 * Top chorded song snippets for the settings presentation preview, one per UI
 * locale, hard-coded so the preview works without a network request.
 *
 * Each entry is the first two sections of the most popular chorded song for
 * that UI language from /api/grid?sort=real_song_usage&dir=desc.
 */
import { DEFAULT_LOCALE, is_locale, type Locale } from '../i18n/locales';

const PRESENTATION_PREVIEW_SONGS: Record<Locale, string> = {
    // 1474: O come all ye faithful
    en: '<verse>O <chord>G</chord>come all ye <chord>D</chord>faithful, <chord>G</chord>joy<chord>D</chord>ful <chord>G</chord>and <chord>C</chord>tri<chord>G</chord>ump<chord>D</chord>hant<br />\nO <chord>Em</chord>come <chord>D</chord>ye, <chord>A</chord>o <chord>D</chord>co<chord>G</chord>me <chord>D</chord>ye <chord>G</chord>to <chord>D</chord>Bet<chord>A</chord>hle<chord>D</chord>hem<br />\n<chord>G</chord>Come and <chord>D</chord>behold <chord>G</chord>Him, <chord>D</chord>born <chord>G</chord>the <chord>Em</chord>King <chord>A</chord>of <chord>D</chord>angels</verse><chorus>O <chord>G</chord>come <chord>D</chord>let <chord>G</chord>us <chord>D</chord>ad<chord>G</chord>ore Him,<br />\nO <chord>G</chord>come <chord>D</chord>let <chord>G</chord>us <chord>D</chord>ad<chord>G</chord>ore <chord>D</chord>Him,<br />\n<chord>G</chord>O <chord>C</chord>come <chord>G</chord>let <chord>D</chord>us <chord>A</chord>ad<chord>D</chord>ore <chord>G</chord>Hi<chord>C</chord>m,<br />\n<chord>G</chord>Chr<chord>D</chord>ist the <chord>G</chord>Lord<chord>C/GG</chord></chorus>',
    // 105086: اشعل قلبى بنار ألهب قلبى بنار
    ar: '<verse>اش<chord>mE.</chord>عل قلبى بنار ألهب قلب<chord>C</chord>ى بنار<br />\nنا<chord>D</chord>ر حبك نار غيرت<chord>7B</chord>ك</verse><verse>فلا<chord>mE</chord> اكون الا لك فلا اكو<chord>C</chord>ن لغيرك<br />\nاكون لك<chord>D</chord> وحدك اشعل قلبى بنا<chord>7B</chord>ر</verse>',
    // 111119: Ente Azîmün
    'ar-EN':
        '<verse><chord>Em</chord>Azîmün ente Yâ Allâh x 3<chord>C (G)</chord></verse><chorus> <chord>Em</chord>İlâhî ve Melîkî x 2<chord>D C</chord><br />\n<chord>Em</chord>Kadîrun ente Yâ Allâh x 3<chord>C (G)</chord><br />\n<chord>Em</chord>Kuddûsün ente Yâ Allâh x 3<chord>C (G)</chord></chorus>',
    // 13318: Sevin dünya
    az: '<verse><chord>D</chord>Sevin dünya! R<chord>E&amp;</chord>əbdir gələn<chord>D</chord>!<br />\n<chord>E&amp;</chord>Şah qəbul edilsi<chord>D</chord>n,<br />\n<chord>D</chord>Hər kəs onda Tapsın ümid<br />\n<chord>D</chord>Sə<chord>E&amp;</chord>slə<chord>D</chord>ri ucalsın, səsləri ucalsın<br />\n<chord>D</chord>Səsləri sevinclə uc<chord>E&amp;</chord>alsı<chord>D</chord>n.</verse><verse><chord>D</chord>Sevinsin yer hö<chord>E&amp;</chord>kmdara<chord>D</chord><br />\n<chord>E&amp;</chord>İnsan səsi qalxs<chord>D</chord>ın<br />\n<chord>D</chord>Çöllər və dağlar Dənizlər, və çaylar<br />\n<chord>D</chord>Qoy nəğmə səsləs<chord>E&amp;</chord>in Qoy nəğmə səsləs<chord>D</chord>in<br />\n<chord>D</chord>Qoy gözəl nəğmə <chord>E&amp;</chord>səsl<chord>D</chord>əsin.</verse>',
    // 14537: Ҝəл Еммануел
    'az-RU':
        '<verse><chord>Dm</chord>Иммануел, Иммануе<chord>Gm/D</chord>л тез<chord>Dm</chord> ҝəл<br />\n<chord>Dm</chord>Бизи бу зүлмə<chord>C/D</chord>тдəн<chord>Dm</chord> ҝəл гуртар<br />\n<chord>Dm</chord>Көлəликдəдир еһтијаҹлы<chord>C/D</chord> халгын<br />\nҺəр зүлмə<chord>Dm</chord> дөзүб <chord>Gm</chord>дуа едирл<chord>Dm</chord>əр</verse><chorus><chord>Dm7</chord>Севин Севин<chord>Gm/D</chord> Исраил<br />\nИмману<chord>Dm</chord>ел хилас едəҹəк<br />\nИм<chord>C/D</chord>мануе<chord>Dm</chord>л хилас едəҹəк</chorus>',
    // 60520: Тиха Нощ Свята нощ
    bg: '<verse>1.<br />\nТ<chord>A</chord>иха нощ! Свята нощ!<br /> <chord>E</chord>Цяла земя <chord>A</chord>е в тишина!<br /> <chord>D</chord>Виж! Витлеемската <chord>A</chord>светла звезда,<br /> <chord>D</chord>Мъдрите води от <chord>A</chord>чужда страна,<br /> <chord>E</chord>Гдето Хрис<chord>C#</chord>тос се ро<chord>F#m</chord>ди<chord>H</chord>и.<br /> <chord>A</chord>Гдето Хрис<chord>E</chord>тос се ро<chord>A</chord>ди.</verse><verse>2.<br />\nТ<chord>A</chord>иха нощ! Свята нощ!<br /> <chord>E</chord>Песен сега <chord>A</chord>на Господа,<br /> <chord>D</chord>Ангели пеят със <chord>A</chord>радостен глас,<br /> <chord>D</chord>Вест за спасение <chord>A</chord>носят до нас!<br /> <chord>E</chord>Ето, Спа<chord>C#</chord>сител дой<chord>F#m</chord>де<chord>H</chord>е!<br /> <chord>A</chord>Ето, Спа<chord>E</chord>сител дой<chord>A</chord>де!</verse>',
    // 104280: Bůh náš
    cs: '<verse><chord>Am</chord>Hvězda nám udala směr,<br />\n<chord>Am</chord>Boží Syn na svět přišel,<br />\n<chord>Am</chord>aby nás provedl tmou,<br />\n<chord>Am</chord>prosme Ho na kolenou,<br />\n<chord>F</chord>malé dítě v jeslích spí,<br />\n<chord>Dm7</chord>na Něj čeká Království.</verse><chorus>Bůh <chord>C</chord>náš, Bůh <chord>Am</chord>náš,<br />\n<chord>F</chord>přicházím a proci<chord>C</chord>tám,<br />\nBůh <chord>C</chord>náš, Bůh <chord>Am</chord>náš,<br />\n<chord>F</chord>láska Boží přišla <chord>C</chord>k nám.<br />\nZachránce <chord>G</chord>náš dnes nám byl <chord>Dm7</chord>dán,<br />\nBůh <chord>F2</chord>náš.</chorus>',
    // 102787: Allein durch Gnade steh ich hier
    de: "<verse><chord>Em</chord>Allein durch <chord>Dsus</chord>Gnade steh ich <chord>C</chord>hier<br />\n<chord>G/B</chord>vor deinem <chord>Em</chord>Thron, mein Gott, bei d<chord>D</chord>ir.<br />\n<chord>Em</chord>Der mich <chord>Dsus</chord>erlöst hat, lädt mich <chord>C</chord>ein,<br />\n<chord>G/B</chord>ganz nah an <chord>Em</chord>seinem Herz zu s<chord>D</chord>ein.<br />\nDurch<chord>G/B</chord>bohrte <chord>C</chord>Hände <chord>D</chord>halten <chord>Em</chord>mich.<br />\n<chord>C</chord>Ich darf bei<chord>Dsus</chord> dir sein ewigl<chord>G</chord>ich.<chord>D/F# C D</chord></verse><verse><chord>Em</chord>Will mich mein <chord>Dsus</chord>Herz erneut ver<chord>C</chord>damm'n<br />\n<chord>G/B</chord>und Satan <chord>Em</chord>flößt mir Zweifel <chord>D</chord>ein,<br />\n<chord>Em</chord>hör ich die <chord>Dsus</chord>Stimme meines <chord>C</chord>Herrn,<br />\n<chord>G/B</chord>die Furcht muss <chord>Em</chord>fliehn, denn ich bin <chord>D</chord>sein.<br />\nO, <chord>G/B</chord>preist den <chord>C</chord>Herrn, der <chord>D</chord>für mich <chord>Em</chord>kämpft<br />\n<chord>C</chord>und meine Seele <chord>Dsus</chord>ewig schü<chord>G</chord>tzt.<chord>D/F#</chord></verse>",
    // 39404: Tú dejaste tu trono
    es: '<verse><chord>F</chord>Tú<chord>-></chord> de<chord>C</chord>jaste tu trono<br />\nY corona por mí,<br />\nAl venir a Belén a nacer;<br />\nMas a ti no fue dado<br />\nEl entrar al mesón,<br />\nY en pesebre te hicieron nacer.</verse><chorus>Ven a mi corazón, oh Cristo,<br />\nPues en él hay lugar para ti;<br />\nVen a mi corazón, oh Cristo, ven,<br />\nPues en él hay lugar para ti.</chorus>',
    // 24088: A l'Agneau de Dieu
    fr: '<verse><chord>Dm</chord>Elevé à la <chord>C</chord>droite de Dieu,<br /><chord>Gm</chord>Couronné de <chord>Dm</chord>mille cou<chord>C</chord>ronnes,<br /><chord>F</chord>Tu resplendis comme un <chord>C</chord>soleil radieux ;<br /><chord>Gm</chord>Les êtres crient au<chord>A4s</chord>tour de ton <chord>A</chord>trône :</verse><chorus><chord>Dm</chord>A l&#39;Agneau de Dieu soit la <chord>C</chord>gloire,<br /><chord>Gm</chord>A l&#39;Agneau de Dieu la vic<chord>Bb</chord>toi<chord>C</chord>re,<br /><chord>F</chord>A l&#39;Agneau de Dieu soit le <chord>C</chord>règne<br />Pour tous les <chord>Gm</chord>siècles, a<chord>A4s</chord>men. <chord>A</chord></chorus>',
    // 87479: Advent
    hu: '<verse><chord>Dm</chord>Sötét fenn az <chord>Am</chord>ég, <chord>F</chord>fény sehol sem <chord>C</chord>ég,<br />\naz <chord>B&amp;</chord>arcomra <chord>F</chord>álmos köd szi<chord>A7</chord>tál;<br />\n<chord>Dm</chord>Süket, sűrű <chord>Am</chord>csönd, <chord>F</chord>némaság kö<chord>C</chord>szönt,<br />\nés <chord>B&amp;</chord>senki nincs, ki <chord>F</chord>fénylő jelet <chord>E</chord>gyújtson az éjsza<chord>A</chord>kán!</verse><chorus>Jöjj el <chord>G</chord>hát Iste<chord>D</chord>nem, lobbants <chord>A</chord>lángot az éjje<chord>Hm</chord>len,<br />\nélő <chord>G</chord>irgalmadat <chord>A</chord>terjeszd ki fö<chord>D</chord>lénk,<chord>A7</chord><br />\njöjj el <chord>G</chord>hát Iste<chord>D</chord>nem, nyíljon <chord>A</chord>már ki a végte<chord>Hm</chord>len,<br />\njöjj el <chord>G</chord>gyermekarcú <chord>D</chord>Isten <chord>A7</chord>szállj kö<chord>D</chord>zénk.</chorus>',
    // 89693: Տիրոջը Նոր Երգ Երգենք
    hy: '<verse>\n<chord>Fm</chord> Տիրոջը <chord>Db</chord>նոր երգ երգենք, <chord>Eb</chord> երգենք և օրհն<chord>Cm</chord>ենք,<br />\n<chord>Fm</chord> Սաղմոսներ<chord>Db</chord>ով ցնծության, <chord>Eb</chord> շեփորի ձ<chord>Fm</chord>այնով,<br />\n<chord>Fm</chord> Թող որ գոռ<chord>Db</chord>ան ծովերը <chord>Eb</chord> լիությամբ անբ<chord>Cm</chord>ավ,<br />\n<chord>Fm</chord> Գետերը թող ծ<chord>Db</chord>ափ տան ձեռքով,<br />\n<chord>Eb</chord> Քանզի Տերն եկ<chord>Fm</chord>ավ <chord>F</chord>\n</verse><chorus>\n<chord>Ab</chord> Ինչ անուն աշխ<chord>Bbm</chord>արհ եկավ, <br />\n<chord>Ab</chord> Մեծ խաղաղությ<chord>Eb</chord>ան իշխան, <br />\n<chord>Fm</chord> Կարեկից ողջ մ<chord>Bbm</chord>արդկության, <br />\n<chord>Db</chord>Հիս<chord>Eb</chord>ուս<chord>Fm</chord>\n</chorus>',
    // 6568: Жым-жырт түн
    kk: '<verse>\nЖым-<chord>A</chord>жырт түн, Ғажап түн!<br />\nМүл<chord>E</chord>гіп тұр ай<chord>A</chord>нала.<br />\nОя<chord>D</chord>у тек, жұбайлар<chord>A</chord> тебіренген,<br />\nС<chord>D</chord>үйкімді Сәбиге <chord>A</chord>еміреніп,<br />\nҚу<chord>E</chord>анышқа кенел<chord>A</chord>ген! Қ<chord>A/E</chord>уаны<chord>E7</chord>шқа ке<chord>A</chord>нелген!\n</verse><verse>\nЖым-жырт түн, Ғажап түн!<br />\nЖар салды көктен үн:<br />\nҚуан, Мәсіх келді дүниеге,<br />\nСендерге құтқарылу әкелді!<br />\nКөктен түсті бір жарық! Көктен түсті бір жарық!\n</verse>',
    // 8595: ٴاربىر ٴسوزدىڭ ماقساتى
    'kk-CN':
        '<verse>\nٴاربىر ٴ<chord>C</chord>سوزدىڭ ماقساتى،<br />\nجۇرەگىمنىڭ ب<chord>G</chord>ارلىق قالاۋ<chord>Am</chord>ى<br />\nماداقت<chord>F</chord>اسىن سەن<chord>G</chord>ى ٴتاڭىر<chord>C</chord>ىم.\n</verse><chorus>\nسەن بار<chord>Am</chord>لىق بۇلتتاردان جوعار<chord>F</chord>ىسىڭ!<br />\nبيىك<chord>Dm</chord>سىڭ سەن ادامزاتتىڭ ويىن<chord>G</chord>ان.<br />\nەركىڭ<chord>Am</chord>دى ىزدەيمىن جۇرەگ<chord>F</chord>ىممەن،<br />\nسەنەم<chord>Dm</chord>ىن مەن قۇدايدىڭ راقىمىن<chord>G</chord>ا.\n</chorus>',
    // 60768: Qurmetteımin Seni balańdaı
    'kk-EN':
        '<verse>Qur<chord>D</chord>metteımin S<chord>G</chord>eni bala<chord>D</chord>ńdaı,<br />\nMad<chord>A</chord>aqtaımyn ánmene<chord>Bm</chord>n tynbaı.<br />\nJar bolshy ma<chord>Em</chord>ǵan Táńir,<br />\nA<chord>G</chord>dalsyń Sen <chord>A</chord>máńgi.<br />\nQ<chord>D</chord>arańǵydan shyǵar<chord>A</chord>ǵan,<br />\n<chord>F#m</chord>Raqymyn mol syıla<chord>Bm</chord>ǵan,<br />\n<chord>G</chord>Kúnámdi ke<chord>D</chord>shirip, ólim<chord>A</chord>nen<br />\nmeni qutqa<chord>G</chord>rǵ<chord>D</chord>an.</verse><chorus>Qutqarý<chord>D</chord>shym meniń, men<chord>A</chord> Seni súıemin.<br />\nSaǵan máńgi <chord>Bm</chord>rızamyn.<br />\nJan<chord>G</chord>-tánimmen Seni, Isa<chord>Em</chord>, jalǵyz Seni,<br />\nMen madaqt<chord>A</chord>aımyn!<br />\nQutqarýshym meniń, men Seni súıemin.<br />\nKeshirshi dep suraımyn.<br />\nMeıirimdi Iemdi, jaqsy adal Iemdi,<br />\nMáńgi jyrlaımyn, máńgi jyrlaımyn.</chorus>',
    // 2353: Îro li Bajarê Dawid
    kmr: '<verse><repeat><chord>Dm</chord> Îro li bajarê Dawid kêf û <chord>Gm</chord>şahiye!<br />\n<chord>Gm</chord> Milyaket li ezmanan dîlanê d<chord>Dm</chord>igirin.</repeat><br />\n<chord>Gm</chord><repeat>Zarokek pêçayî ye di afirekî de,<br />\n<chord>Dm</chord>Ev zarok Xilaskarê <chord>Cm</chord>hemû gela<chord>Dm</chord>n e.</repeat></verse><verse> <repeat><chord>Gm</chord> Mizgîniya min li we,<br /> <chord>Dm</chord> Xilaskarê me hat.<br />\n<chord>Cm</chord> şivanan bikevin rê,<br /> hemû netewan werin <br />\n<chord>Gm</chord> bi perizin <chord>Dm</chord>wî.</repeat></verse>',
    // 49837: تۇ پیروز ي
    'kmr-AR':
        '<verse><repeat count="2"><chord>Dm</chord> ناڤِه تَه <chord>Gm</chord>چْقاس <chord>E♭</chord>شِرین <chord>Dm</chord>َه،<br /> رَهما تَه <chord>Gm</chord>چْقاس <chord>F</chord>مَزْن <chord>Gm</chord>َه.<br /> <chord>Dm</chord> أم هَیرا<chord>Gm</chord>نا هَزكْرْنا <chord>E♭</chord>تَه نَه،<br /> <chord>Dm</chord> كَرَم بْ<chord>Gm</chord>كَه وَرَه، مَه تَ<chord>F</chord>زَه بْ<chord>Dm</chord>كَه.</repeat></verse><chorus><repeat count="2"><chord>F</chord>تۇ پیروز ي، تۇ پیروز ي.<br />\n<chord>F</chord>َم پَسنِه تَه دْدْن یا <chord>E♭</chord>خۇدان.<br />\n<chord>Gm</chord>تۇ پیروز ي، تۇ پیروز ي.<br />\n<chord>Dm</chord>َم پَسنِه تَه <chord>F</chord>دْدْن <chord>E♭</chord>یا خۇ<chord>Dm</chord>دان.</repeat><br /> </chorus>',
    // 88180: 꽃들도
    ko: '<verse><chord>E</chord>이 곳에 <chord>A</chord>생명샘 <chord>B</chord>솟아나<chord>C#m7</chord><br />\n눈물 골짝<chord>A</chord> 지나갈<chord>B7</chord> 때에<chord>E</chord><br />\n<chord>E</chord>머잖아 <chord>A</chord>열매 <chord>B</chord>맺히고<chord>C#m7</chord><br />\n웃음 소리<chord>A</chord> 넘쳐 나<chord>B7</chord>리라<chord>E</chord></verse><verse><chord>E/G#</chord>꽃들도 <chord>A</chord>구름도<chord>B</chord><br />\n바람도 <chord>E</chord>넓은 바다도<chord>B/D# C#m7</chord><br />\n찬양하라 <chord>A</chord>찬양하라 예수<chord>B7</chord>를<chord>E</chord><br />\n<chord>E/G#</chord>하늘을 울<chord>A</chord>리며<chord>B</chord><br />\n노래해 <chord>E</chord>나의 영혼아<chord>B/D# C#m7</chord><br />\n은혜의 주 <chord>A</chord>은혜의 주 은혜의<chord>B7</chord> 주<chord>E</chord></verse>',
    // 12459: Кандай сонун кыштын күнү
    ky: '<verse>К<chord>D</chord>андай сонун кыштын күн<chord>G</chord>ү, аязда,<br />\n<chord>G</chord>Атка чекке<chord>A</chord>н чана менен <chord>D</chord>бараткан.<br />\n<chord>D</chord>Ат үстүндө коңгуроолор ш<chord>G</chord>ыңгырап,<br />\nЖ<chord>G</chord>орголого<chord>A</chord>н атыб<chord>A7</chord>ызга абдан ж<chord>D</chord>арашкан.</verse><chorus>Т<chord>D</chord>өрөлдү, төрөлдү, Ыйса төрөлдү.<br />\n<chord>G</chord>Уксун муну<chord>D</chord> баарыс<chord>A</chord>ы, жашы жана карысы.<br />\nТ<chord>D</chord>өрөлдү, төрөлдү, Ыйса төрөлдү.<br />\nШ<chord>G</chord>аңдуу ырдай<chord>D</chord>т жүрө<chord>A</chord>гүм, Ыйса<chord>D</chord> төрөлдү.</chorus>',
    // 17254: چەكسىز مەيكىن االام
    'ky-CN':
        '<verse>چ<chord>G</chord>ەكسىز مەيكىن اال<chord>Em</chord>ام، كەرەمەتتۉۉ دۉينۅ<br />\nداڭا<chord>C</chord>زالايت، وو<chord>Am</chord> قۇداي<chord>D</chord>ىم، اتىڭدى.<br />\nش<chord>G</chord>ىلدىر بۇلاقتار<chord>Em</chord> دا، اق مۅڭگۉ توولور دا<br />\nداڭقتايت<chord>C</chord>، تەڭىر، س<chord>Am</chord>ەنىن <chord>D</chord>ۇلۇۇ سۉيۉۉڭدۉ.</verse><verse>ك<chord>G</chord>ۅز تويعۇس كۅرك<chord>Em</chord>ۅم تالاا گۉلدۅرۉ،<br />\nم<chord>Am</chord>ۇقام سايراعان بۇل<chord>D</chord>بۇلدار داڭقتايت سەنى.<br />\nك<chord>G</chord>ۅپكۅك اسمانىڭ،<chord>Em</chord> وو قانداي ۇقمۇش!<br />\nج<chord>C</chord>اراتتىڭ انى سە<chord>D</chord>ن ۇلۇۇ قولۇڭ مەنەن!</verse>',
    // Malagasy preview song
    mg: "<verse><chord>G</chord>Avia ry olona <chord>D</chord>rehetra<br />\n<chord>Em</chord>Mba hidera ny <chord>C</chord>Tompo<br />\n<chord>G</chord>Fa lehibe ny <chord>D</chord>fitiavany<br />\n<chord>Em</chord>Sy ny <chord>C</chord>famindramp<chord>G</chord>ony.</verse><chorus><chord>C</chord>Midera anao <chord>G</chord>iza<br />\n<chord>Am</chord>Ry Jesosy <chord>D</chord>malala<br />\n<chord>C</chord>Midera anao <chord>G</chord>iza<br />\n<chord>D</chord>Miaraka amin'ny <chord>G</chord>anjely.</chorus>",
    // 4264: Олон жилийн өмнө
    mn: '<verse><chord>G</chord>Олон жилийн өмнө <chord>Am</chord>Бетлехемд<br />\nАриун <chord>D7</chord>Библид бичигдсэ<chord>G</chord>нээр<br />\nАврагч Эзэн <chord>Am</chord>Есүс<br />\nӨ<chord>D7</chord>нөөдөр мэндэл<chord>G</chord>лээ</verse><chorus><chord>G</chord>Сонсооч <chord>Am</chord>элч нар <chord>D</chord>дуулан <chord>Bm7</chord>байна<br />\n<chord>Em</chord>Хаан Э<chord>Am</chord>зэн төр<chord>D7</chord>лөө<br />\nХүн <chord>G</chord>бүхэнд аврал ө<chord>Am</chord>гөхийн тулд<br />\nХри<chord>D7</chord>ст Эзэн мэндэл<chord>G</chord>лээ</chorus>',
    // 63434: Incrível Graça
    pt: '<verse><chord>B</chord>Quem do pecado quebra a força,<chord>E</chord> cujo amor é mais poderoso<br />\n<chord>G#m</chord>O Rei da glória,<chord>F#</chord> Ele é o Rei dos <chord>E</chord>reis</verse><verse><chord>B</chord>Quem com trovões faz tremer a terra, <chord>E</chord>quem com espanto nos tira o ar<br />\n<chord>G#m</chord>O Rei da glória,<chord>F#</chord> Ele é o Rei dos <chord>E</chord>reis</verse>',
    // 45124: Славь душа Господа
    ru: '<chorus>Припев:<br />Славь, душ<chord>C</chord>а, Господ<chord>G</chord>а, Сл<chord>D/F#</chord>авь, душ<chord>Em</chord>а,<br /><chord>C</chord>Имя Свят<chord>G</chord>ое <chord>Dsus4</chord>Его. <chord>D</chord><br />Пой <chord>C</chord>Ему, как никог<chord>Em</chord>да, п<chord>C</chord>ой, д<chord>D</chord>уш<chord>Em</chord>а,<br />Бл<chord>C</chord>агослов<chord>D</chord>и Госпо<chord>C/G</chord>да. <chord>G C/G G</chord></chorus><verse>1 Куплет:<br />С<chord>C</chord>олнце вста<chord>G</chord>ёт, новый д<chord>D</chord>ень при<chord>Em</chord>ходит,<br /><chord>C</chord>Время оп<chord>G</chord>ять хвалу<chord>D</chord> возд<chord>Em</chord>ать<br />За вс<chord>C</chord>ё, что Ты мне д<chord>G</chord>ал, и за к<chord>D</chord>аждый новый вд<chord>Em</chord>ох мой<br /><chord>C2</chord>Я буду п<chord>G</chord>еть и на <chord>Dsus4</chord>закате <chord>D</chord>дня<chord>G</chord>. <chord>Gsus4 G</chord></verse>',
    // 112452: Strácam svoj dych
    sk: '<chorus><chord>Cm</chord> Strácam <chord>G#</chord>svoj dych nad <chord>D#</chord>tým, aký si m<chord>Gm7</chord>ilujúci Otec náš.</chorus><verse><chord>Cm7</chord>S úžasom hľadím <chord>A#</chord>na tvoju tvár<chord>Fm7</chord>, ako žiari,<chord>Gm7</chord> horí, neuhasína.<br />\nA v tejto žiare ja túžim stáť,lebo tam, kde svetlo prinášaš, ja dýcham zas.<br />\nS úžasom hľadím na tvoju tvár, ako žiari, horí, neuhasína.<br />\nA v tejto žiare ja túžim stáť, lebo aj keď iní odídu, ty ostávaš.</verse>',
    // 183: Esenlik Tüm İnsanlara, Korkunuz Olmasın
    tr: "<verse><chord>Dm</chord>Esenlik tüm insanlara, korku<chord>Gm</chord>nuz olma<chord>Dm</chord>sın<br />\nKur<chord>Dm</chord>tarıcımız Rab İsa düny<chord>Gm</chord>amıza d<chord>A</chord>oğdu!<br />\nŞey<chord>Gm</chord>tan'ın gücünd<chord>F</chord>en kurtardı <chord>Dm</chord>biz kaybolmuş<chord>C</chord>ken</verse><chorus>Size <chord>F</chord>sevinç ve <chord>A7</chord>müjde getir<chord>Dm</chord>dik, sevine<chord>C</chord>lim!<br />\nSize <chord>F</chord>sevinç ve <chord>A7</chord>müjde getir<chord>Dm</chord>dik.</chorus>",
    // 14714: Есенлик Тюм Инсанлара, Коркунуз Олмасън
    'tr-RU':
        "<verse><chord>Dm</chord>Есенлик тюм инсанлара, корку<chord>Gm</chord>нуз олма<chord>Dm</chord>сън<br />\nКур<chord>Dm</chord>таръджъмъз Раб Иса дюнй<chord>Gm</chord>амъза д<chord>A</chord>оду!<br />\nШей<chord>Gm</chord>тан'ън гюджюнд<chord>F</chord>ен куртардъ <chord>Dm</chord>биз кайболмуш<chord>C</chord>кен</verse><chorus>Сизе <chord>F</chord>севинч ве <chord>A7</chord>мюжде гетир<chord>Dm</chord>дик, севине<chord>C</chord>лим!<br />\nСизе <chord>F</chord>севинч ве <chord>A7</chord>мюжде гетир<chord>Dm</chord>дик.</chorus>",
    // 9152: بىرسى بار
    'ug-CN':
        '<verse><chord>Am</chord>زۇلمەتتىن <chord>Dm</chord>يول ئاچ<chord>G</chord>قان بىرسى <chord>Am</chord>بار،<br />\n<chord>Am</chord>شەيتان قور<chord>Dm</chord>قۇپ قاچ<chord>G</chord>قان بىرسى<chord>E</chord> بار.<br />\n<chord>Am</chord>ەينە كۆك<chord>Dm</chord>تە، <chord>G</chord>وڭ قول تە<chord>Am</chord>رەپتە،<br />\nماڭا <chord>F</chord>پاك نۇر چاچقان بىرسى <chord>G</chord>بار.</verse><verse><chord>Am</chord>سۆيگۈدىن <chord>Dm</chord>دەرىس بەر<chord>G</chord>گەن، بىرسى <chord>Am</chord>بار،<br />\n<chord>Am</chord>ىپپەتلىك<chord>Dm</chord> قىز تۇق<chord>G</chord>قان بىرسى <chord>E</chord>بار،<br />\n<chord>Am</chord>گۇنايىم<chord>Dm</chord>نى قى<chord>G</chord>لىپ كەچۈ<chord>Am</chord>رۈم،<br />\nئىسسىق <chord>F</chord>قۇچاق ئاچقان بىرسى <chord>G</chord>بار.<br />\nئىسسىق <chord>F</chord>قۇچاق ئاچقان بىرسى <chord>Esus</chord>بار.<chord>E</chord></verse>',
    // 90421: Kuylashar Farishtalar
    'uz-EN':
        '<verse><chord>A</chord>Kuylashar Farishtalar<br />\nYerga ohang <chord>E</chord>tara<chord>A</chord>lar<br />\n<chord>A</chord>Javoban bunga togʻlar<br />\nShodlik sados<chord>E</chord>in be<chord>A</chord>rar</verse><verse><chord>A</chord>Choʻponlar nechun shodsiz?<br />\nAyting nega t<chord>E</chord>inmays<chord>A</chord>iz?<br />\n<chord>A</chord>Bu qanday Hush xabarki<br />\nOsmon oshdi k<chord>E</chord>uying<chord>A</chord>iz?</verse>',
};

const PRESENTATION_PREVIEW_SONG_IDS: Record<Locale, number> = {
    en: 1474,
    ar: 105086,
    'ar-EN': 111119,
    az: 13318,
    'az-RU': 14537,
    bg: 60520,
    cs: 104280,
    de: 102787,
    es: 39404,
    fr: 24088,
    hu: 87479,
    hy: 89693,
    kk: 6568,
    'kk-CN': 8595,
    'kk-EN': 60768,
    kmr: 2353,
    'kmr-AR': 49837,
    ko: 88180,
    ky: 12459,
    'ky-CN': 17254,
    mg: 1474,
    mn: 4264,
    pt: 63434,
    ru: 45124,
    sk: 112452,
    tr: 183,
    'tr-RU': 14714,
    'ug-CN': 9152,
    'uz-EN': 90421,
};

export function presentation_preview_song(locale: string | undefined): { lang: Locale; songxml: string; id: number } {
    const lang: Locale = is_locale(locale) ? locale : DEFAULT_LOCALE;
    return { lang, songxml: PRESENTATION_PREVIEW_SONGS[lang], id: PRESENTATION_PREVIEW_SONG_IDS[lang] };
}
