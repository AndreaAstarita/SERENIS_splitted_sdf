/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 */
define(['N/search', 'N/record', 'N/log'], (search, record, log) => {

    const SEARCH_ID = 'customsearch_ser_delete_records';

    const getInputData = () => {
        return search.load({
            id: SEARCH_ID
        });
    };

    const map = (context) => {
        try {
            const result = JSON.parse(context.value);
            //log.debug("result", result)

            const recId = result.id;
            const recType = result.recordType;

            if (!recId || !recType) {
                log.error('Dati insufficienti', `id=${recId}, type=${recType}`);
                return;
            }

            log.debug('Elimino record', `type=${recType}, id=${recId}`);

            //record.Type.VENDOR_PAYMENT;

            record.delete({
                type: recType,
                id: recId
            });

            // Non serve più un contatore globale: il fatto che la map sia stata eseguita è sufficiente
        } catch (e) {
            log.error('Errore in map', e);
        }
    };

    const summarize = (summary) => {
        // Numero di chiavi processate dalla map = numero di record su cui hai tentato la delete
        let deletedCount = 0;

        summary.mapSummary.keys.iterator().each((key) => {
            deletedCount++;
            return true;
        });

        // summary.seconds ti dà già il tempo totale di esecuzione dello script
        log.audit('UB - Eliminazione Vendor Payment', {
            deletedRecords: deletedCount,
            executionTime_seconds: summary.seconds,
            usage: summary.usage,
            yields: summary.yields
        });

        summary.mapSummary.errors.iterator().each((key, error) => {
            log.error(`Errore in map per key ${key}`, error);
            return true;
        });

        if (summary.inputSummary.error) {
            log.error('Errore in inputSummary', summary.inputSummary.error);
        }
    };

    return {
        getInputData,
        map,
        summarize
    };
});
