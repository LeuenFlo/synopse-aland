(function () {
  window.SYNOPSE_CONFIG = {
    explorerTopicGroups: [
      {
        id: "origin",
        label: "Vorbereitung und Herkunft Jesu",
        items: [
          {
            id: "preface",
            label: "1. Vorspann",
            alandNos: [1],
            map: { x: 18, y: 12, displayX: 45.2, displayY: 13.8, location: "Prolog", kind: "symbol", labelDirection: "e" },
          },
          {
            id: "birth-childhood",
            label: "2. Geburt und Kindheit",
            alandNos: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
            map: { x: 55.153, y: 45.911, location: "Bethlehem", kind: "point", labelDirection: "w" },
          },
          {
            id: "preparation",
            label: "3. Vorbereitung",
            alandNos: [13, 14, 15, 16, 17, 18, 19, 20],
            map: { x: 63.662, y: 43.258, location: "Qasr al-Yahud", kind: "point", labelDirection: "e" },
          },
          {
            id: "john-public-beginning",
            label: "4. Beginn des öffentlichen Wirkens Jesu (nach Johannes)",
            alandNos: [21, 22, 23, 24, 25, 26, 27, 28, 29],
            map: { x: 58.56, y: 25.068, location: "Kafr Kanna", kind: "point", labelDirection: "w" },
          },
        ],
      },
      {
        id: "galilee",
        label: "Öffentliches Wirken in Galiläa",
        items: [
          {
            id: "galilee-ministry",
            label: "5. Wirken Jesu in Galiläa",
            alandNos: [30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49],
            map: { x: 64.375, y: 22.378, displayX: 64.9, displayY: 22.05, location: "Kapernaum", kind: "point", labelDirection: "e" },
          },
          {
            id: "sermon-on-mount",
            label: "6. Bergpredigt (nach Matthäus)",
            alandNos: [50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76],
            map: {
              x: 63.895,
              y: 22.384,
              displayX: 63.2,
              displayY: 22.2,
              location: "Berg der Seligpreisungen",
              kind: "point",
              labelDirection: "nw",
            },
          },
          {
            id: "sermon-on-plain",
            label: "7. Rede in der Ebene (nach Lukas)",
            alandNos: [77, 78, 79, 80, 81, 82, 83],
            map: { x: 62.61, y: 23.462, displayX: 61.95, displayY: 23.72, location: "Ebene von Gennesaret", kind: "point", labelDirection: "sw" },
          },
          {
            id: "galilee-continued",
            label: "8. Wirken Jesu in Galiläa (Fortsetzung)",
            alandNos: [
              84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107,
              108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128,
              129, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 141, 142, 143, 144, 145, 146, 147, 148, 149,
              150, 151, 152, 153, 154, 155, 156,
            ],
            map: { x: 65.763, y: 21.801, displayX: 66.35, displayY: 22.38, location: "Bethsaida", kind: "point", labelDirection: "ne" },
          },
        ],
      },
      {
        id: "journey",
        label: "Weg nach Jerusalem",
        items: [
          {
            id: "way-to-cross",
            label: "9. Der Weg zum Kreuz",
            alandNos: [157, 158, 159, 160, 161, 162, 163, 164, 165, 166, 167, 168, 169, 170, 171, 172, 173],
            map: {
              x: 67.333,
              y: 15.078,
              location: "Caesarea Philippi",
              kind: "route",
              labelDirection: "e",
              path: [[67.333, 15.078], [65.763, 21.801], [64.751, 23.622]],
            },
          },
          {
            id: "last-journey-luke",
            label: "10. Letzte Reise nach Jerusalem (nach Lukas)",
            alandNos: [
              174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185, 186, 187, 188, 189, 190, 191, 192, 193, 194,
              195, 196, 197, 198, 199, 200, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211, 212, 213, 214, 215,
              216, 217, 218, 219, 220, 221, 222, 223, 224, 225, 226, 227, 228, 229, 230, 231, 232, 233, 234, 235, 236,
              237,
            ],
            map: {
              x: 61.576,
              y: 42.878,
              location: "Jericho",
              kind: "route",
              labelDirection: "w",
              path: [[64.751, 23.622], [63.8, 31.4], [63.1, 37.5], [61.576, 42.878], [56.611, 44.6]],
            },
          },
          {
            id: "tabernacles-john",
            label: "11. Jesus beim Laubhüttenfest (nach Johannes)",
            alandNos: [238, 239, 240, 241, 242, 243, 244, 245, 246, 247, 248, 249, 250],
            map: { x: 55.889, y: 44.444, displayX: 54.7, displayY: 45.05, location: "Tempelberg", kind: "point", labelDirection: "w" },
          },
          {
            id: "judea-ministry",
            label: "12. Wirken in Judäa",
            alandNos: [251, 252, 253, 254, 255, 256, 257, 258, 259, 260, 261, 262, 263, 264, 265, 266, 267, 268],
            map: { x: 56.611, y: 44.6, displayX: 57.9, displayY: 44.95, location: "Bethanien", kind: "point", labelDirection: "e" },
          },
        ],
      },
      {
        id: "jerusalem",
        label: "Wirken in Jerusalem",
        items: [
          {
            id: "final-ministry-jerusalem",
            label: "13. Letztes Wirken in Jerusalem",
            alandNos: [269, 270, 271, 272, 273, 274, 275, 276, 277, 278, 279, 280, 281, 282, 283, 284, 285, 286],
            map: { x: 55.889, y: 44.444, displayX: 54.75, displayY: 43.85, location: "Jerusalem / Tempel", kind: "point", labelDirection: "w" },
          },
          {
            id: "olivet-discourse",
            label: "14. Rede vom Ende (Ölbergrede)",
            alandNos: [287, 288, 289, 290, 291, 292, 293, 294, 295],
            map: { x: 56.142, y: 44.441, displayX: 56.85, displayY: 43.82, location: "Ölberg", kind: "point", labelDirection: "e" },
          },
          {
            id: "before-passion-conclusion",
            label: "15. Schluss des Berichts vor der Passion",
            alandNos: [296, 297, 298, 299, 300, 301, 302, 303, 304],
            map: { x: 56.269, y: 44.456, displayX: 56.85, displayY: 45.45, location: "Bethphage / Jerusalem", kind: "point", labelDirection: "ne" },
          },
        ],
      },
      {
        id: "passion",
        label: "Passion (Leiden und Tod)",
        items: [
          {
            id: "passion-narrative",
            label: "16. Passionsgeschichte",
            alandNos: [
              305, 306, 307, 308, 309, 310, 311, 312, 313, 314, 315, 316, 317, 318, 319, 320, 321, 322, 323, 324, 325,
              326, 327, 328, 329, 330, 331, 332, 333, 334, 335, 336, 337, 338, 339, 340, 341, 342, 343, 344, 345, 346,
              347, 348, 349, 350, 351,
            ],
            map: {
              x: 55.986,
              y: 44.412,
              displayX: 56.25,
              displayY: 46,
              location: "Gethsemane → Grabeskirche",
              kind: "route",
              labelDirection: "e",
              path: [[56.142, 44.441], [55.986, 44.412], [55.744, 44.431]],
            },
          },
        ],
      },
      {
        id: "resurrection",
        label: "Auferstehung und Erscheinungen",
        items: [
          {
            id: "resurrection",
            label: "17. Auferstehung",
            alandNos: [352, 353, 354, 355, 356, 357, 358, 359, 360],
            map: { x: 55.744, y: 44.431, displayX: 55.1, displayY: 45.82, location: "Grabeskirche", kind: "point", labelDirection: "e" },
          },
          {
            id: "gospel-endings",
            label: "18. Evangelienausgänge",
            alandNos: [363, 364, 365, 366, 367],
            map: {
              x: 64.751,
              y: 23.622,
              displayX: 63.85,
              displayY: 24.28,
              location: "Jerusalem ↔ Galiläa",
              kind: "split",
              labelDirection: "e",
              path: [[56.142, 44.441], [61.576, 42.878], [64.751, 23.622]],
            },
          },
        ],
      },
    ],
    presetGroups: [
      {
        id: "occurrence",
        label: "Kommt im Ereignis vor",
        presets: [
          { id: "has_mt", label: "Matthäus", title: "Nur Ereignisse, die Matthäus erzählt" },
          { id: "has_mk", label: "Markus", title: "Nur Ereignisse, die Markus erzählt" },
          { id: "has_lk", label: "Lukas", title: "Nur Ereignisse, die Lukas erzählt" },
          { id: "has_jn", label: "Johannes", title: "Nur Ereignisse, die Johannes erzählt" },
        ],
      },
      {
        id: "patterns",
        label: "Gemeinsam erzählt",
        presets: [
          {
            id: "triple",
            label: "In Mt, Mk und Lk",
            title: "Matthäus, Markus und Lukas zugleich (kein reines Johannes-Ereignis)",
          },
          {
            id: "q",
            label: "Nur Mt und Lk",
            title: "Nur bei Matthäus und Lukas, nicht bei Markus (Fachbegriff: Q-Material)",
          },
          {
            id: "syn_only",
            label: "Ohne Johannes-Evangelium",
            title: "Die Johannes-Spalte ist in diesem Ereignis leer (nur Mt/Mk/Lk)",
          },
        ],
      },
      {
        id: "unique",
        label: "Nur in einem Evangelium",
        presets: [
          {
            id: "sg_mt",
            label: "Matthäus",
            title: "Nur bei Matthäus, bei Markus und Lukas dieses Ereignis nicht",
          },
          { id: "sg_mk", label: "Markus", title: "Nur bei Markus, bei Matthäus und Lukas nicht" },
          { id: "sg_lk", label: "Lukas", title: "Nur bei Lukas, bei Matthäus und Markus nicht" },
          {
            id: "sg_jn",
            label: "Johannes",
            title: "Nur im Johannesevangelium, bei keinem der drei Synoptiker",
          },
        ],
      },
    ],
    translationLangOrder: [
      { key: "de", label: "Deutsch" },
      { key: "en", label: "English" },
      { key: "fr", label: "Français" },
      { key: "it", label: "Italiano" },
      { key: "es", label: "Español" },
      { key: "la", label: "Latina" },
      { key: "el", label: "Greek" },
    ],
    translations: [
      {
        id: "menge",
        lang: "de",
        label: "Menge 1939",
        path: "/data/translations/german/menge.json",
        info:
          "Die Bibelübersetzung von Hermann Menge orientiert sich bewusst an der klassischen deutschen Bibelsprache und steht der Luthertradition nahe. Das Neue Testament erschien 1931, die vollständige Bibel mit dem Alten Testament 1939. Die Menge-Bibel war über viele Jahrzehnte eine weit verbreitete Alternative zu Luther- und Elberfelder-Ausgaben.",
        infoUrl: "https://de.wikipedia.org/wiki/Hermann_Menge",
      },
      {
        id: "leonberger_na28",
        lang: "de",
        label: "Leonberger Bibel 2015",
        path: "/data/translations/german/leonberger_na28.json",
        info:
          "Die Leonberger Bibel ist eine urtextnahe deutsche Übersetzung, die eigens für die digitale Nutzung entwickelt wurde und laufend überarbeitet wird. Diese Ausgabe bietet das Neue Testament auf Grundlage des kritischen Textes von Nestle-Aland 28. Die Übersetzung folgt einem möglichst wörtlichen Ansatz und achtet auf eine konsequente Wiedergabe zentraler Begriffe.",
        infoUrl: "https://bibelberater.de/bibeluebersetzung/leonberger-bibel/",
      },
      {
        id: "offene_bibel_studienausgabe",
        lang: "de",
        label: "Offene Bibel (in Arbeit)",
        path: "/data/translations/german/offene_bibel_studienausgabe.json",
        info:
          "Die Offene Bibel ist ein gemeinschaftliches deutschsprachiges Übersetzungsprojekt. Die Studienausgabe verbindet einen gut verständlichen Text mit Hinweisen zur Textgestalt und zum Übersetzungsstand. Sie eignet sich besonders für Vergleiche mit älteren oder stärker wörtlich ausgerichteten deutschen Bibelübersetzungen.",
        infoUrl: "https://de.wikipedia.org/wiki/Offene_Bibel",
      },
      {
        id: "elberfelder_1905",
        lang: "de",
        label: "Elberfelder 1905",
        path: "/data/translations/german/elberfelder_1905.json",
        info:
          "Die Elberfelder Bibel entstand im pietistischen Umfeld und verfolgt das Ziel, den hebräischen und griechischen Ausgangstext möglichst genau wiederzugeben. Die hier verwendete Ausgabe von 1905 gehört zu den klassischen älteren Fassungen vor den grossen späteren Revisionen. Sprache und Schreibweise spiegeln den Stil deutscher Bibeldrucke des frühen 20. Jahrhunderts wider.",
        infoUrl: "https://de.wikipedia.org/wiki/Elberfelder_Bibel",
      },
      {
        id: "luther_1912",
        lang: "de",
        label: "Luther 1912",
        path: "/data/translations/german/luther_1912.json",
        info:
          "Die Lutherbibel von 1912 ist eine Revision der Übersetzung Martin Luthers und war im deutschsprachigen Protestantismus lange eine wichtige Standardausgabe. Sie bewahrt den vertrauten Klang der Luthersprache, zeigt aber zugleich die Orthographie und den Sprachgebrauch des frühen 20. Jahrhunderts. Damit verbindet sie reformatorische Tradition mit einer historischen Sprachstufe der Moderne.",
        infoUrl: "https://de.wikipedia.org/wiki/Lutherbibel",
      },
      {
        id: "zurcher_1931",
        lang: "de",
        label: "Zürcher 1931",
        path: "/data/translations/german/zurcher_1931.json",
        info:
          "Die Zürcher Bibel steht in der reformierten Übersetzungstradition und ist historisch mit der Zwingli-Bibel verbunden. Die Ausgabe von 1931 bietet eine klare und für ihre Zeit moderne Sprache. Sie ist ein wichtiger Bezugspunkt für den bibeldeutschen Stil der Zwischenkriegszeit, besonders im schweizerischen Raum.",
        infoUrl: "https://de.wikipedia.org/wiki/Zürcher_Bibel",
      },
      {
        id: "volxbibel_nt",
        lang: "de",
        label: "Volxbibel 2012",
        path: "/data/translations/german/volxbibel_nt.json",
        info:
          "Die Volxbibel ist eine freie moderne Bibelübersetzung in alltagsnaher Sprache. Sie entstand im Umfeld von Martin Dreyer und der Bewegung der Jesus Freaks und wird gemeinschaftlich weiterentwickelt. In dieser App ist das Neue Testament eingebunden, das sprachlich bewusst gegenwartsnah und niedrigschwellig formuliert ist.",
        infoUrl: "https://de.wikipedia.org/wiki/Volxbibel",
      },
      {
        id: "greek_slb",
        lang: "el",
        label: "Greek",
        path: "/data/translations/greek/greek_slb.json",
        info:
          "Το SBL Greek New Testament είναι μια κριτική έκδοση της ελληνικής Καινής Διαθήκης, που δημοσιεύτηκε από τη Society of Biblical Literature. Προορίζεται κυρίως για μελέτη, διδασκαλία και έρευνα και διατίθεται ελεύθερα σε ψηφιακή μορφή. Αποτελεί χρήσιμο κείμενο αναφοράς για τη σύγκριση χειρογράφων και εκδόσεων.",
        infoUrl: "https://www.sblgnt.com/",
      },
      {
        id: "byz_2013",
        lang: "el",
        label: "Byz 2013 (Robinson–Pierpont)",
        path: "/data/translations/greek/byz_2013.json",
        info:
          "Η έκδοση Byzantine Textform 2013 των Maurice A. Robinson και William G. Pierpont παρουσιάζει το ελληνικό κείμενο της Καινής Διαθήκης σύμφωνα με τη βυζαντινή χειρόγραφη παράδοση. Δεν ταυτίζεται με τον Textus Receptus, αλλά βασίζεται σε ευρύτερη αξιολόγηση πολλών χειρογράφων. Χρησιμοποιείται συχνά για συγκρίσεις κειμένου και για εργαλεία κριτικής του κειμένου.",
        infoUrl: "https://en.wikipedia.org/wiki/Byzantine_text-type",
      },
      {
        id: "web",
        lang: "en",
        label: "World English Translation",
        labelLong: "World English Translation (WEB)",
        path: "/data/translations/english/WEB.json",
        info:
          "The World English Bible is a modern English translation in the public domain, based in part on the American Standard Version of 1901. It was prepared for broad digital use and is widely used in websites, apps, and comparison tools. Its language is more contemporary than older classic English translations.",
        infoUrl: "https://worldenglish.bible/",
      },
      {
        id: "kjv",
        lang: "en",
        label: "English KJV",
        labelLong: "King James Version (KJV, 1769)",
        path: "/data/translations/english/KJV.json",
        info:
          "The King James Version is one of the most influential English Bible translations in history. The 1769 edition represents the classic standard form of the KJV and preserves its distinctive early modern style. It remains an important reference point for historical and literary comparison.",
        infoUrl: "https://en.wikipedia.org/wiki/King_James_Version",
      },
      {
        id: "asv",
        lang: "en",
        label: "English ASV",
        labelLong: "American Standard Version (ASV, 1901)",
        path: "/data/translations/english/ASV.json",
        info:
          "The American Standard Version of 1901 is a historically important English Bible translation with a strongly literal approach. For many readers it served as a major Protestant reference Bible before the rise of most modern English versions. It is especially useful for comparison with the King James tradition and other formal translations.",
        infoUrl: "https://en.wikipedia.org/wiki/American_Standard_Version",
      },
      {
        id: "segond_1910",
        lang: "fr",
        label: "Louis Segond 1910",
        path: "/data/translations/french/segond_1910.json",
        info:
          "La Bible de Louis Segond, dans son édition de 1910, est l’une des traductions protestantes françaises les plus connues. Elle a longtemps servi de version de référence en Suisse romande et dans une grande partie du monde francophone. Son style reflète la langue biblique classique du début du XXe siècle.",
        infoUrl: "https://fr.wikipedia.org/wiki/Bible_Segond",
      },
      {
        id: "riveduta_1927",
        lang: "it",
        label: "Riveduta 1927",
        path: "/data/translations/italian/riveduta_1927.json",
        info:
          "La Riveduta del 1927 è una storica traduzione protestante italiana, legata alla tradizione della Bibbia Riveduta. Il suo lessico e la sua sintassi riflettono l’italiano del primo Novecento. Rimane un importante testo di confronto per lo studio delle traduzioni bibliche italiane in pubblico dominio.",
        infoUrl: "https://ebible.org/ita1927/",
      },
      {
        id: "sparv",
        lang: "es",
        label: "Reina-Valera 1909",
        path: "/data/translations/spanish/SpaRV.json",
        info:
          "La Reina-Valera de 1909 forma parte de la tradición bíblica protestante más difundida en lengua española. Durante mucho tiempo fue una edición de referencia para iglesias, lectores y estudios bíblicos en el mundo hispanohablante. Su estilo conserva rasgos clásicos que la hacen especialmente útil para comparaciones históricas.",
        infoUrl: "https://es.wikipedia.org/wiki/Reina-Valera",
      },
      {
        id: "vulgate",
        lang: "la",
        label: "Vulgata Clementina",
        path: "/data/translations/latin/VulgClementine.json",
        info:
          "Vulgata Clementina est editio latina Bibliorum a Clemente VIII confirmata, quae per multa saecula in Ecclesia Catholica late adhibita est. Textus hic ad traditionem Sixto-Clementinam anni 1592 pertinet. Magna est utilitas eius ad comparationes historicas, liturgicas et philologicas.",
        infoUrl: "https://de.wikipedia.org/wiki/Vulgata",
      },
    ],
    quickTranslationDe: "menge",
    quickTranslationEn: "web",
    quickTranslationFr: "segond_1910",
    quickTranslationIt: "riveduta_1927",
    quickTranslationEs: "sparv",
    quickTranslationEl: "greek_slb",
    defaultStarterAlands: [18, 269, 352],
  };
})();
