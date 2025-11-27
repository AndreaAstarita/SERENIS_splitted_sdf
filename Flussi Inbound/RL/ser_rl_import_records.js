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
 * @NApiVersion 2.1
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

            var t_call_start = Date.now();
            var t_get_start = null;
            var t_get_end = null;
            var t_call_end = null;


            var scriptObj = runtime.getCurrentScript();
            var recType = scriptObj.getParameter({ name: 'custscript_rl_recordtype_mod' });
            log.debug('Script parameter recType: ' + scriptObj.getParameter({ name: 'custscript_rl_recordtype_mod' }));
            var recordTypeLineID = scriptObj.getParameter({ name: 'custscript_rl_recordtypelineid_mod' });
            log.debug('Script parameter recordTypeLineID: ' + scriptObj.getParameter({ name: 'custscript_rl_recordtypelineid_mod' }));
            var keyfield = scriptObj.getParameter({ name: 'custscript_rl_keyfield_mod' });
            log.debug('Script parameter keyField: ' + scriptObj.getParameter({ name: 'custscript_rl_keyfield_mod' }));


            if (recType == "vendorbill") {
                var requestBodyCopy = requestBody

                log.audit("requestBodyCopy", requestBodyCopy["item"])

                if ("item" in requestBody) {

                    var count = 0;
                    requestBodyCopy["item"].forEach(function (line) {
                        if ("custcol_4601_witaxamount" in line) {
                            requestBody["item"][count]["custcol_4601_witaxamount"] = parseFloat(line["custcol_4601_witaxamount"]) * (-1)
                        }

                        count += 1
                        return true;
                    })
                }

                log.audit("requestBody con cambio di segno di custcol_4601_witaxamount: ", requestBody)

            }

            //gestione log
            var payload_log = {
                "custrecord_ser_payload_log": JSON.stringify(requestBody),
                "custrecord_ser_recordtype_log": recType,
            }

            if ("externalid" in requestBody) {
                payload_log["custrecord_ser_externalid_log"] = requestBody["externalid"]
            }


            /* 
            ISTRUZIONI MODULO RESTLET:
                insieme di funzioni con lo scopo di standardizzare la creazione e l'update di record a partire da una chiamata restlet
                PARAMETRI: getDataRecord(inputDatas, recordType, recordTypeLineID, keyField)
                    inputDatas: payload in formato JSON inviato dal cliente contenente tutti i dati
                    recordType: il record type sul quale si deve agire
                    recordTypeLineID: campo che identifica univocamente le linee (nel caso siano presenti campi di linea)
                    keyField: campo che identifica univocamente il record (solitamente o l'internalId o l'externalId)
            */
            t_get_start = Date.now();
            var recordId = module_rl.getDataRecord(requestBody, recType, recordTypeLineID, keyfield);
            t_get_end = Date.now();
            if (recordId.success) {
                // ===== TIMING END & LOG =====
                t_call_end = Date.now();
                var get_ms = (t_get_start && t_get_end) ? (t_get_end - t_get_start) : null;
                var total_ms = t_call_end - t_call_start;

                // Log compatto delle tempistiche
                log.audit('RL timings', {
                    startedAt: new Date(t_call_start).toISOString(),
                    endedAt: new Date(t_call_end).toISOString(),
                    getDataRecord_ms: get_ms,
                    total_doPost_ms: total_ms
                });
                log.debug('biz_rl_import_customer<br>REC: ', recordId);

                return recordId;
            }
            log.debug('recordId: ', 'Fail');

            payload_log["custrecord_ser_err_titolo_log"] = recordId.error.message || ""
            payload_log["custrecord_ser_err_descr_log"] = recordId

            var logRecord = record.create({
                type: "customrecord_ser_inbound_log",
                isDynamic: true,
            })


            for (const [key, value] of Object.entries(payload_log)) {
                logRecord.setValue({
                    fieldId: key,
                    value: value
                })
            }
            var logId = logRecord.save();

            log.debug("payload_log", payload_log)

            // {
            //     "error": {
            //         "code": "SSS_INVALID_SRCH_OPERATOR",
            //             "message": "An nlobjSearchFilter contains an invalid operator, or is not in proper syntax: externalid.",
            //                 "full_error": "SSS_INVALID_SRCH_OPERATOR: An nlobjSearchFilter contains an invalid operator, or is not in proper syntax: externalid."
            //     }
            // }

            var errCode = recordId?.error?.code || 'UNKNOWN_ERROR';
            var errMsg = recordId?.error?.message || 'Unexpected error';

            // Crea un oggetto errore NetSuite
            const resp = {
                name: errCode,                // deve essere stringa
                message: errMsg,              // messaggio leggibile
            };

            // Lancia direttamente l'errore
            throw resp;
            //throw recordId;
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