/* eslint-disable no-restricted-syntax */
/* eslint-disable eqeqeq */
/* eslint-disable guard-for-in */
/* eslint-disable no-lonely-if */
/* eslint-disable camelcase */
/* eslint-disable no-loop-func */
/* eslint-disable block-scoped-var */
/* eslint-disable brace-style */
/* eslint-disable no-redeclare */
/**
 * @NApiVersion 2.x
 * @NScriptType Restlet
 * @NModuleScope SameAccount
 */
define(['N/log', 'N/record', 'N/query', 'N/search', 'N/file', 'N/runtime', './../MODULES/MODULE_RL'],
    /**
     * @param {log} log
     * @param {record} record
     */

    function (log, record, query, search, file, runtime, module_rl) {

        /**
     * Function called upon sending a GET request to the RESTlet.
     *
     * @param {Object} requestParams - Parameters from HTTP request URL; parameters will be passed into function as an Object (for all supported content types)
     * @returns {string | Object} HTTP response body; return string when request Content-Type is 'text/plain'; return Object when request Content-Type is 'application/json'
     * @since 2015.1
     */
        function doGet(requestParams) {
            // Sviluppo futuro: il cliente passa un ID e il servizio GET gli restituisce il Json con tutti i dati del record corrispondente
        }

        /**
     * Function called upon sending a PUT request to the RESTlet.
     *
     * @param {string | Object} requestBody - The HTTP request body; request body will be passed into function as a string when request Content-Type is 'text/plain'
     * or parsed into an Object when request Content-Type is 'application/json' (in which case the body must be a valid JSON)
     * @returns {string | Object} HTTP response body; return string when request Content-Type is 'text/plain'; return Object when request Content-Type is 'application/json'
     * @since 2015.2
     */
        function doPut(requestBody) {

        }

        /**
     * Function called upon sending a RECST request to the RESTlet.
     *
     * @param {string | Object} requestBody - The HTTP request body; request body will be passed into function as a string when request Content-Type is 'text/plain'
     * or parsed into an Object when request Content-Type is 'application/json' (in which case the body must be a valid JSON)
     * @returns {string | Object} HTTP response body; return string when request Content-Type is 'text/plain'; return Object when request Content-Type is 'application/json'
     * @since 2015.2
     */
        function doPost(requestBody) {
            var scriptObj = runtime.getCurrentScript();
            var recType = scriptObj.getParameter({ name: 'custscript_rl_recordtype_mod' });
            log.debug('Script parameter recType: ' + scriptObj.getParameter({ name: 'custscript_rl_recordtype_mod' }));
            var recordTypeLineID = scriptObj.getParameter({ name: 'custscript_rl_recordtypelineid_mod' });
            log.debug('Script parameter recordTypeLineID: ' + scriptObj.getParameter({ name: 'custscript_rl_recordtypelineid_mod' }));
            var keyfield = scriptObj.getParameter({ name: 'custscript_rl_keyfield_mod' });
            log.debug('Script parameter keyField: ' + scriptObj.getParameter({ name: 'custscript_rl_keyfield_mod' }));


            /* 
            ISTRUZIONI MODULO RESTLET:
                insieme di funzioni con lo scopo di standardizzare la creazione e l'update di record a partire da una chiamata restlet
                PARAMETRI: getDataRecord(inputDatas, recordType, recordTypeLineID, keyField)
                    inputDatas: payload in formato JSON inviato dal cliente contenente tutti i dati
                    recordType: il record type sul quale si deve agire
                    recordTypeLineID: campo che identifica univocamente le linee (nel caso siano presenti campi di linea)
                    keyField: campo che identifica univocamente il record (solitamente o l'internalId o l'externalId)
            */
            var recordId = module_rl.getDataRecord(requestBody, recType, recordTypeLineID, keyfield);
            if (recordId.success) {
                log.debug('biz_rl_import_customer<br>REC: ', recordId);
                if (recType == 'invoice' || recType == 'creditmemo' || recType == 'journalentry') {
                    var inv = record.load({
                        type: recType,
                        id: recordId.internalId,
                        isDynamic: true
                    });
                    var nInvoice = inv.getValue({
                        fieldId: 'tranid'
                    });
                    // if (recType == 'invoice' || recType == 'creditmemo' || recType == 'journalentry') {
                    //     recordId['#code'] = nInvoice;
                    // }
                    // else {
                    //     recordId['#' + recType] = nInvoice;
                    // }

                    // Solo per Invoice e CM ritorno la data di creazione
                    if (recType == 'invoice' || recType == 'creditmemo') {
                        // var tranDate = inv.getValue({
                        //     fieldId: 'trandate'
                        // });
                        // log.debug('tranDate: <br>new Date:', tranDate + '<br>' + new Date(tranDate).toLocaleDateString("it-IT"));

                        // ESTRAGGO LA SYSDATE dal DB
                        var sql = "SELECT SESSIONTIMEZONE sessiontimezone, " +
                            "TO_CHAR(CURRENT_TIMESTAMP, 'YYYY-MM-DD\"T\"HH24:MI:SS') currdate, " +
                            "TO_CHAR(CURRENT_TIMESTAMP - 1, 'YYYY-MM-DD\"T\"HH24:MI:SS') currdateieri, " +
                            "TO_CHAR(SYSDATE, 'YYYY-MM-DD HH24:MI:SS') sysdate  " +
                            "FROM DUAL";

                        var results = query.runSuiteQL({ query: sql }).asMappedResults();

                        if (results.length > 0) {
                            var sessionTimezone = results[0].sessiontimezone;
                            var currentTimestamp = results[0].currdate;
                            var ieriTimestamp = results[0].currdateieri;
                            var sysdate = results[0].sysdate;

                            log.debug('SESSIONTIMEZONE', sessionTimezone);
                            log.debug('CURRENT_TIMESTAMP', currentTimestamp);
                            log.debug('CURRENT_TIMESTAMP - 1', ieriTimestamp);
                            log.debug('SYSDATE', sysdate);
                        } else {
                            log.debug('No results found');
                        }
                        // Estraggo direttamente la data che mi serve con il fuso orario e il giorno sottratto.
                        var sqlDataIeri = "SELECT TO_CHAR(SYSDATE - 1 + (7/24), 'YYYY-MM-DD\"T\"HH24:MI:SS') AS val_data FROM DUAL";
                        var results1 = query.runSuiteQL({ query: sqlDataIeri }).asMappedResults();
                        if (results1.length > 0) {
                            var sessionTimezone = results1[0].val_data;
                            log.debug('val_data: sysdate + 7 ore di fuso orario, sottratta di un giorno', sessionTimezone);
                        } else {
                            log.debug('No results found');
                        }
                        // Fine estrazione data

                        if (recType == 'invoice') {
                            // Trasforma la variabile nel corrispondente oggetto data in formato Javascript
                            var dateParts = ieriTimestamp.split(/[-T:]/);
                        } else if (recType == 'creditmemo') {
                            // Trasforma la variabile nel corrispondente oggetto data in formato Javascript
                            var dateParts = currentTimestamp.split(/[-T:]/);
                        }

                        // Attenzione: il mese è 0-based, quindi devi sottrarre 1 dal mese
                        var jsDate = new Date(Date.UTC(dateParts[0], dateParts[1] - 1, dateParts[2], dateParts[3], dateParts[4], dateParts[5]));
                        log.debug('dateParts originali: ', dateParts);
                        log.debug('Giorno ==> dateParts[2]: ', dateParts[2]);

                        jsDate.setUTCHours(22, 0, 0, 0); // Fisso l'orario alle 22:00:00 per evitare qualsiasi problema di fuso orario
                        log.debug('jsDate settata alle 22: ', jsDate);
                        // log.debug('Data Attuale: ', new Date());
                        // var currentDate = new Date();
                        // currentDate.setHours(0, 0, 0, 0); // Imposta l'ora a mezzanotte: FONDAMENTALE PER EVITARE PROBLEMI DI FUSO ORARIO, che potrebbero sballare la sottrazione della data
                        // currentDate.setDate(currentDate.getDate() - 1);
                        // var menouno = currentDate;
                        // // ATTENZIONE: SE ASSEGNO LA VARIABILE DIRETTAMENTE, OTTERRò UN OGGETTO TIMESTAMP CHE DOVRò RICONVERTIRE USANDO new Date()
                        // // Se invece assegno la variavile DOPO aver eseguito l'operazione di sottrazione del giorno, ottengo un oggetto di tipo Date
                        // log.debug('menouno: ', menouno);
                        // inv.setValue({
                        //     fieldId: 'trandate',
                        //     value: menouno
                        // });
                        // var menounoIta = menouno; // Per motivi sconosciuti, se metto la data in formato italiano, mi restituisce un formato che non c'entra. Quindi sono costretto ad estrarre le componenti e a ricostruirla come stringa.
                        // log.debug('menounoIta: ', menounoIta);
                        // const day = ((menounoIta.getDate()) > 9) ? (menounoIta.getDate()) : '0' + (menounoIta.getDate()) // Returns day (1-31)
                        // const month = ((menounoIta.getMonth() + 1) > 10) ? (menounoIta.getMonth() + 1) : '0' + (menounoIta.getMonth() + 1); // Returns month (0-11, so add 1)
                        // const year = menounoIta.getFullYear();   // Returns full year (e.g., 2023)

                        // log.debug('day: ', day);
                        // log.debug('month: ', month);
                        // log.debug('year: ', year);
                        // recordId['date'] = day + '/' + month + '/' + year;

                        // assegno la data direttamente da quella in sql
                        //recordId['date'] = dateParts[2] + '/' + dateParts[1] + '/' + dateParts[0];

                        inv.setValue({
                            fieldId: 'trandate',
                            value: jsDate
                        });
                        log.debug("inv.getValue({" +
                            "fieldId: 'trandate'," +
                            "});",
                            inv.getValue({
                                fieldId: 'trandate'
                            })
                        );
                        try {
                            // L'externalId diventa il numero progressivo:
                            var protocollo = inv.getValue({
                                fieldId: 'custbody_nexil_numb_prog'
                            });
                            log.debug('protocollo: ', protocollo);
                            // inv.setValue({
                            //     fieldId: 'externalid',
                            //     value: String(protocollo)
                            // });
                            if (recType == 'invoice') {
                                inv.setValue({
                                    fieldId: 'memo',
                                    value: "INV_" + String(protocollo)
                                });
                            } else if (recType == 'creditmemo') {
                                inv.setValue({
                                    fieldId: 'memo',
                                    value: "CM_" + String(protocollo)
                                });
                            }
                            inv.save();
                            log.debug('Ho salvato il record: ', nInvoice);
                        } catch (e) {
                            log.debug('Errore: ', e);
                        }

                    }
                    return recordId;
                } else {
                    return recordId;
                }


            }
            log.debug('recordId: ', 'Fail');
            return recordId;
        }
        /*
        {
            "internalId": 1139,
            "success": true
        }
        */
        /**
     * Function called upon sending a DELETE request to the RESTlet.
     *
     * @param {Object} requestParams - Parameters from HTTP request URL; parameters will be passed into function as an Object (for all supported content types)
     * @returns {string | Object} HTTP response body; return string when request Content-Type is 'text/plain'; return Object when request Content-Type is 'application/json'
     * @since 2015.2
     */
        function doDelete(requestParams) {

        }

        return {
            /* 'get': doGet,
            put: doPut, */
            post: doPost/* ,
        'delete': doDelete */
        };
    });