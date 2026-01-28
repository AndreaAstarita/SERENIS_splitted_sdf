/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 */
define(['N/search', 'N/record', 'N/log'], (search, record, log) => {

    const SAVED_SEARCH_ID = 'customsearch_ser_incasso_testata';
    const FIELD_PAY_DATE_PRINT = 'custbody_pay_date_print';

    const getInputData = () => search.load({ id: SAVED_SEARCH_ID });

    const map = (context) => {
        try {
            const row = JSON.parse(context.value);
            const values = row.values;

            const invoiceId = values['GROUP(internalid)']?.value;
            const payDate = values['MAX(trandate.applyingTransaction)'];

            if (!invoiceId || !payDate) return;

            record.submitFields({
                type: record.Type.INVOICE,
                id: invoiceId,
                values: { [FIELD_PAY_DATE_PRINT]: payDate },
                options: { enableSourcing: false, ignoreMandatoryFields: true }
            });

            log.audit('Updated', `Invoice ${invoiceId} -> ${FIELD_PAY_DATE_PRINT}=${payDate}`);

        } catch (e) {
            log.error('Map error', e);
        }
    };

    const summarize = (summary) => {
        if (summary.inputSummary?.error) {
            log.error('Input error', summary.inputSummary.error);
        }
        summary.mapSummary.errors.iterator().each((key, err) => {
            log.error(`Map error key=${key}`, err);
            return true;
        });
        log.audit('Done', { usage: summary.usage, yields: summary.yields, concurrency: summary.concurrency });
    };

    return { getInputData, map, summarize };
});
