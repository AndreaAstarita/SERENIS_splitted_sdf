/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 */
define(['N/search', 'N/record', 'N/log'], (search, record, log) => {

    const SAVED_SEARCH_ID = 'customsearch_ser_tax_description';
    const SUBLIST_ID = 'item';
    const TARGET_COL = 'custcol_taxcode_desc_print';

    const getInputData = () => search.load({ id: SAVED_SEARCH_ID });

    const map = (context) => {
        try {
            const row = JSON.parse(context.value);

            const tranId = row.id; // es: "276380"
            const lineId = row.values.line; // es: "2"
            const desc = row.values['description.taxItem']; // es: "Esente Iva art.10"

            if (!tranId || !lineId || !desc) return;

            context.write({
                key: String(tranId),
                value: JSON.stringify({ lineId: String(lineId), desc: String(desc) })
            });

        } catch (e) {
            log.error('Map error', e);
        }
    };

    const reduce = (context) => {
        const tranId = context.key;

        try {
            // lineId -> desc
            const byLineId = {};
            for (const v of context.values) {
                const o = JSON.parse(v);
                byLineId[o.lineId] = o.desc;
            }

            const rec = record.load({ type: record.Type.INVOICE, id: tranId, isDynamic: false });

            const lineCount = rec.getLineCount({ sublistId: SUBLIST_ID });
            let dirty = false;

            for (let i = 0; i < lineCount; i++) {
                const currentLineId = String(rec.getSublistValue({
                    sublistId: SUBLIST_ID,
                    fieldId: 'line',
                    line: i
                }));

                const newDesc = byLineId[currentLineId];
                if (!newDesc) continue;

                rec.setSublistValue({
                    sublistId: SUBLIST_ID,
                    fieldId: TARGET_COL,
                    line: i,
                    value: newDesc
                });

                dirty = true;
            }

            if (dirty) {
                //rec.save({ enableSourcing: false, ignoreMandatoryFields: true });
                log.audit('Saved', `Transaction ${tranId} updated`);
            } else {
                log.debug('No changes', `Transaction ${tranId}: no matching lines`);
            }

        } catch (e) {
            log.error(`Reduce error tranId=${tranId}`, e);
        }
    };

    const summarize = (summary) => {
        if (summary.inputSummary?.error) log.error('Input error', summary.inputSummary.error);

        summary.mapSummary.errors.iterator().each((key, err) => {
            log.error(`Map error key=${key}`, err);
            return true;
        });

        summary.reduceSummary.errors.iterator().each((key, err) => {
            log.error(`Reduce error key=${key}`, err);
            return true;
        });

        log.audit('Done', { usage: summary.usage, yields: summary.yields, concurrency: summary.concurrency });
    };

    return { getInputData, map, reduce, summarize };
});
