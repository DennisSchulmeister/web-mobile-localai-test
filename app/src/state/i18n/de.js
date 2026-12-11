/**
 * Web/Mobile Test for Local AI
 * © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
 *
 * This source code is licensed under the BSD 3-Clause License found in the
 * LICENSE file in the root directory of this source tree.
 */

export default {
    homePage: {
        index: {
            shortName: "Seiten",
            pageTitle: "Inhaltsverzeichnis",
            loading:   "Liste wird geladen …",
        },
        search: {
            shortName:   "Suche",
            pageTitle:   "Semantische Suche",
            placeholder: "Suchbegriff",
            searchAll:   "Volltextsuche",
            matchText:   "Direkter Textvergleich",
            submit:      "Suchen",
            download:    "Download",
            embedding:   "Embedding",
            search:      "Suche",
        },
        info: {
            shortName: "Info",
            pageTitle: "Verfügbare Backends",
            loading:   "Lädt …",
        },
    },
    notFoundPage: {
        pageTitle: "Nicht gefunden",
        title:     "Seite nicht gefunden",
        message:   "Die gewünschte Seite wurde nicht gefunden.",
        backLink:  "Zurück zur Startseite",
    },
    textPage: {
        content: {
            shortName: "Inhalt",
            pageTitle: "Seite anzeigen",
        },
        summary: {
            shortName: "Kürzen",
            pageTitle: "Seite zusammenfassen",
            length:    "Länge",
            tokens:    "Tokens",
            submit:    "Start",
            working:   "Antwort wird generiert",
            answer:    "Antwort",
        },
        qa: {
            shortName:   "Fragen",
            pageTitle:   "Fragen beantworten",
            placeholder: "Frage",
            submit:      "Start",
            working:     "Antwort wird generiert",
            answer:      "Antwort",
        },
        translation: {
            shortName: "Übersetzen",
            pageTitle: "Seite übersetzen",
            source:    "Von",
            target:    "Nach",
            submit:    "Start",
            working:   "Antwort wird generiert",
            answer:    "Antwort",
        },
    },
    welcomePage: {
        title:      "Willkommen",
        nextStep:   "Weiter",
        cancel:     "Abbrechen",
        obligatory: "Bitte füllen Sie alle Pflichtfelder aus.",
        verifyAccessCode: {
            language:   "Sprache",
            accessCode: "Zugangscode",
            hint:       "Leer lassen, um die Anwendung ohne Testaufzeichnung zu starten.",
        },
        chooseTestPlan: {
            chooseTestType:   "Wie wollen Sie testen?",
            continueTestPlan: "Automatisch durch Fortführen eines vorherigen Testplans",
            startNewTestPlan: "Automatisch durch Starten oder Neustarten eines Testplans",
            manualTest:       "Manuell ohne einen Testplan zu befolgen",
            testPlan:         "Testplan",
            currentStatus:    "Status",
            currentStep:      "Schritt",
            timestamp:        "Geändert am",
            status: {
                RUNNING:  "In Ausführung",
                PAUSED:   "Pausiert",
                FINISHED: "Abgeschlossen",
                ABORTED:  "Abgebrochen",
            },
        },
        createTestRun: {
            appType:         "App-Typ",
            deviceType:      "Gerätetyp",
            deviceModel:     "Gerätemodell",
            deviceYear:      "Modelljahr",
            deviceCPU:       "CPU",
            osFamily:        "Betriebssystemfamilie",
            osVersion:       "Betriebssystemversion",
            browserFamily:   "Browser-Familie",
            browserVersion:  "Browser-Version",
            remarks:         "Anmerkungen",
            saveBackendInfo: "Informationen zu den verfügbaren KI-Backends aufzeichnen",
            appTypes: {
                ANDROID: "Android",
                BROWSER: "Browser",
            },
            deviceTypes: {
                PHONE:  "Smartphone",
                TABLET: "Tablet",
                PC:     "Personal Computer",
                OTHER:  "Sonstige",
            },
            operatingSystemFamilies: {
                ANDROID:  "Android",
                IOS:      "iOS",
                LINUX:    "Linux",
                MACOS:    "mac OS",
                SAILFISH: "Sailfish",
                WINDOWS:  "Windows",
                OTHER:    "Sonstige",
            },
            browserFamilies: {
                BRAVE:   "Brave",
                CHROME:  "Chrome",
                EDGE:    "Edge",
                FIREFOX: "Firefox",
                OPERA:   "Opera",
                SAFARI:  "Safari",
                OTHER:   "Sonstige",
            },
        },
    },
    chatPage: {
        shortName:         "Chat",
        titleTextPage:     "Chat zur Seite",
        titleHome:         "Kontextfreier Chat",
        placeholder1:      "Frage mich irgendwas (auf Englisch).",
        placeholder2:      "Beachte:",
        placeholder3:      "Ich beantworte zwar deine Fragen, merke mir aber den Inhalt unseres Gesprächs nicht. Das heißt, jede Frage muss ohne die vorherigen Nachrichten zu kennen beantwortbar sein. Außerdem mache ich viele Fehler. Prüfe daher alle meine Antworten. Manchmal erzähle ich auch Unsinn. In diesem Fall stelle dieselbe Frage einfach nochmal. 🙃",
        roleUser:          "Benutzer",
        roleAssistant:     "Assistent",
        reset:             "Neuer Chat",
        message:           "Nachricht",
        options:           "Optionen",
        maxTokens:         "Max Tokens",
        temperature:       "Temperatur",
        repetitionPenalty: "Keine Wdh.",
        sampling:          "Sampling",
        answer:            "Antwort",
    },
    modelSelector: {
        title: "Sprachmodell",
        current: {
            title:      "Aktuell verwendet",
            loading:    "Modell wird geladen.",
            noneLoaded: "Es wurde noch keine Modell geladen."
        },
        load: {
            title:   "Modell laden",
            backend: "Inferenz-Backend",
            model:   "Sprachmodell",
            dtype:   "Datentyp",
            device:  "Ausführung",
            load:    "Laden",
        }
    },
    backend: {
        base: {
            name:           "Kein Name",
            notImplemented: "Nicht implementiert!",
        },
        android: {
            name:               "ONNX Runtime (Android native)",
            alreadyRunning:     "Textgenerierung läuft bereits.",
            generationCanceled: "Textgenerierung abgebrochen.",
        },
        transformers: {
            name:           "Transformers.js",
            alreadyRunning: "Textgenerierung läuft bereits.",
            invalidAnswer:  "Ungültige Antwort des Modells: {output}",
            noTextOutput:   "Das Modell hat keinen Text erzeugt",
            info: {
                notAvailable:                "Nicht verfügbar",
                noWebGpuSupport:             "Nicht verfügbar (WebGPU wird nicht unterstützt)",
                webGpuCount0:                "0 WebGPU-Adapter",
                webGpuCount1:                "1 WebGPU-Adapter",
                browser:                     "Browser",
                backendType:                 "Backend-Typ",
                devices:                     "Ausführung",
                userAgentData:               "User Agent",
                platform:                    "Plattform",
                deviceMemory:                "Hauptspeicher",
                hardwareConcurrency:         "Hardware-Nebenläufigkeit",
                gpuCount:                    "GPU-Adapter",
                gpuDescription:              "GPU-Beschreibung",
                maxBufferSize:               "Maximale Puffergröße",
                maxStorageBufferBindingSize: "Maximale Puffer-Binding-Größe",
            },
        },
    },
    textGenerationStats: {
        numberTokens:    "Tokens",
        firstToken:      "Erstes Token",
        tokensPerSecond: "Tokens/Sek",
    },
    api: {
        testRun: {
            invalidAccessCode: "Üngültiger Zugangscode!",
            accessCodeExpired: "Der Zugangscode ist abgelaufen!",
            saveFailed:        "Fehler beim Speichern des Testereignisses (Status Code $STATUS$)!",
        },
    },
};
