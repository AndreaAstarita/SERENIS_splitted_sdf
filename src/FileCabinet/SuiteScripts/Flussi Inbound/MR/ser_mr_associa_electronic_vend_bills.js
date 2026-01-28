/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 * @NModuleScope Public
 *
 * Titolo: SER - XML Match Bill - Dumper M/R
 * Descrizione:
 *  - getInputData: carica la saved search 'customsearch_ser_xml_match_bill'
 *  - map: logga la riga corrente e, nello stesso step, carica 'customsearch_ser_bill_match_xml' e ne logga i risultati
 *  - reduce: non utilizzato (no aggregazione richiesta)
 *  - summarize: report finale su errori e contatori
 */
define(['N/search', 'N/log', 'N/record'], (search, log, record) => {



    /**
     * getInputData:
     *  Restituisce direttamente la saved search: il framework emetterà ogni result al map.
     */
    const getInputData = () => {
        try {
            const s = search.load({ id: 'customsearch_ser_xml_match_bill' });
            log.audit({
                title: 'getInputData',
                details: `Loaded saved search 'customsearch_ser_xml_match_bill'`
            });
            return s;
        } catch (e) {
            log.error({ title: 'getInputData - cannot load customsearch_ser_xml_match_bill', details: e });
            throw e;
        }
    };

    /**
     * map:
     *  - stampa la riga corrente proveniente dalla prima saved search
     *  - carica ed esegue la seconda saved search, stampando i risultati
     */
    const map = (context) => {
        try {
            // context.value è una stringa JSON con id/values/columns della result
            const curr = JSON.parse(context.value);


            // Log dettagli della riga corrente
            log.debug({
                title: 'MAP - current row (customsearch_ser_xml_match_bill)',
                details: curr
            });

            var electronicInternalId = curr.values.internalid.value;
            var electronicDate = curr.values.custrecord_nexil_elect_impbill_docda;
            var electronicImporto = curr.values.custrecord_nexil_elect_impbill_total;
            var electronicNumDoc = curr.values.custrecord_nexil_elect_impbill_docno;
            var electronicVendor = curr.values["internalid.CUSTRECORD_NEXIL_ELECT_IMPBILL_VEDID"].value;

            // Controllo campi obbligatori per i filtri
            if (!electronicVendor || !electronicNumDoc || !electronicDate) {
                log.debug({
                    title: 'MAP - skipped row (missing filter fields)',
                    details: {
                        electronicInternalId,
                        electronicVendor,
                        electronicNumDoc,
                        electronicDate
                    }
                });
                return; // SKIP della riga corrente
            }



            // Carica la seconda saved search
            let s2 = search.load({ id: 'customsearch_ser_bill_match_xml' });

            var dynamicFilters = []

            dynamicFilters.push(["vendor.internalid", "is", electronicVendor])
            dynamicFilters.push("AND")

            // dynamicFilters.push(["totalamount", "equalto", parseFloat(electronicImporto)])
            dynamicFilters.push(["custbody_nexil_numb_vendorbillrefnum", "is", electronicNumDoc])
            dynamicFilters.push("AND")

            dynamicFilters.push(["custbody_nexil_numb_vendorbillrefdate", "on", electronicDate])

            if (dynamicFilters[0]) {
                var newFilterExpression = s2.filterExpression;
                if (newFilterExpression.length !== 0) {
                    newFilterExpression.push('AND');
                }
                dynamicFilters.forEach(function (filt) {
                    newFilterExpression.push(filt);
                });
                s2.filterExpression = newFilterExpression;
            }

            log.debug("filterExpression", s2.filterExpression)

            s2.run().each(function (res) {
                log.debug("res customsearch_ser_bill_match_xml", res)

                var vendorbillId = res.id;
                var vendorbillUpdateId = record.submitFields({
                    type: "vendorbill",
                    id: vendorbillId,
                    values: {
                        "custbody_nexil_elect_importedbill": electronicInternalId
                    },
                    options: {
                        enableSourcing: false,
                        ignoreMandatoryFields: true
                    }
                });
                log.debug("vendorbillUpdateId", vendorbillUpdateId)

                var electbillUpdateId = record.submitFields({
                    type: "customrecord_nexil_elect_import_bill",
                    id: electronicInternalId,
                    values: {
                        "custrecord_nexil_elect_impbill_transact": vendorbillId,
                        "custrecord_nexil_elect_impbill_accou": true
                    },
                    options: {
                        enableSourcing: false,
                        ignoreMandatoryFields: true
                    }
                });
                log.debug("electbillUpdateId", electbillUpdateId)
            })

        } catch (e) {
            log.error({ title: 'MAP - error', details: e });
            // Propaga o gestisci: qui continuiamo senza throw per non fermare tutto
        }
    };

    /**
     * reduce: non richiesto per questa esigenza, ma lasciato per completezza.
     */
    const reduce = (context) => {
        try {
            // No-op
            log.debug({ title: 'REDUCE - noop', details: `key=${context.key}, values count=${context.values.length}` });
        } catch (e) {
            log.error({ title: 'REDUCE - error', details: e });
        }
    };

    /**
     * summarize: riepilogo esecuzione e errori.
     */
    const summarize = (summary) => {
        try {

            if (summary.inputSummary && summary.inputSummary.error) {
                log.error({ title: 'SUMMARIZE - input error', details: summary.inputSummary.error });
            }

            summary.mapSummary.errors.iterator().each((key, err) => {
                log.error({ title: `SUMMARIZE - map error for key ${key}`, details: err });
                return true;
            });

            summary.reduceSummary.errors.iterator().each((key, err) => {
                log.error({ title: `SUMMARIZE - reduce error for key ${key}`, details: err });
                return true;
            });

            log.audit({ title: 'SUMMARIZE - end', details: 'Completed.' });
        } catch (e) {
            log.error({ title: 'SUMMARIZE - error', details: e });
        }
    };

    return { getInputData, map, reduce, summarize };
});
