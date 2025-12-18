/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define(['N/record', 'N/error'], (record, error) => {
    
    // Configurazione: inserisci qui le tipologie di conto da controllare
    // Usa i nomi esatti come appaiono in NetSuite (inglese)
    const ACCOUNT_TYPES_TO_CHECK = [
        'Expense',              // Spese
        'Cost of Goods Sold',   // Costo del venduto
        'Income',               // Ricavi
        'Other Income',         // Altri ricavi
        // Aggiungi altre tipologie secondo necessità:
        // 'Other Expense', 'Fixed Asset', 'Other Current Asset', etc.
    ];
    
    /**
     * Before Submit - Validazione prima del salvataggio
     */
    function beforeSubmit(context) {
        // Esegui solo in creazione e modifica
        if (context.type !== context.UserEventType.CREATE && 
            context.type !== context.UserEventType.EDIT) {
            return;
        }
        
        const newRecord = context.newRecord;
        const lineCount = newRecord.getLineCount({ sublistId: 'line' });
        const errorsFound = [];
        
        log.debug('Validation Started', `Checking ${lineCount} lines`);
        
        // Itera su tutte le righe del journal
        for (let i = 0; i < lineCount; i++) {
            // Ottieni l'account della riga corrente
            const accountId = newRecord.getSublistValue({
                sublistId: 'line',
                fieldId: 'account',
                line: i
            });
            
            // Se l'array è vuoto, controlla tutte le righe
            // Altrimenti controlla solo se l'account è nella lista
            if (ACCOUNT_TYPES_TO_CHECK.length === 0 || shouldCheckAccount(accountId)) {
                
                const department = newRecord.getSublistValue({
                    sublistId: 'line',
                    fieldId: 'department',
                    line: i
                });
                
                const classValue = newRecord.getSublistValue({
                    sublistId: 'line',
                    fieldId: 'class',
                    line: i
                });
                
                const accountText = newRecord.getSublistText({
                    sublistId: 'line',
                    fieldId: 'account',
                    line: i
                });
                
                // Verifica se Department o Class sono vuoti
                const missingFields = [];
                if (!department) missingFields.push('Department');
                if (!classValue) missingFields.push('Class');
                
                if (missingFields.length > 0) {
                    errorsFound.push({
                        line: i + 1,
                        account: accountText || accountId,
                        missing: missingFields.join(' e ')
                    });
                }
            }
        }
        
        // Se ci sono errori, blocca il salvataggio
        if (errorsFound.length > 0) {
            let errorMessage = 'Errore salvataggio Journal Entry:\n\n';
            
            errorsFound.forEach(err => {
                errorMessage += `Riga ${err.line} (Conto: ${err.account}): manca ${err.missing}\n`;
            });
            
            log.error('Validation Failed', errorMessage);
            
            throw error.create({
                name: 'VALIDATION_ERROR',
                message: errorMessage,
                notifyOff: false
            });
        }
        
        log.debug('Validation Passed', 'All required fields are populated');
    }
    
    /**
     * Verifica se l'account deve essere controllato in base alla tipologia
     */
    function shouldCheckAccount(accountId) {
        // Se l'array è vuoto, non controlla nessun conto
        if (!accountId || ACCOUNT_TYPES_TO_CHECK.length === 0) {
            return false;
        }
        
        try {
            // Carica il record del conto per ottenere la tipologia
            const accountRecord = record.load({
                type: record.Type.ACCOUNT,
                id: accountId,
                isDynamic: false
            });
            
            // Ottiene il valore testuale della tipologia (es. "Expense", "Income")
            const accountType = accountRecord.getText({ fieldId: 'accttype' });
            
            log.debug('Account Check', `Account ID: ${accountId}, Type: ${accountType}`);
            
            // Controlla se la tipologia è nella lista configurata
            return ACCOUNT_TYPES_TO_CHECK.includes(accountType);
            
        } catch (e) {
            log.error('Error loading account', `Account ID: ${accountId}, Error: ${e.message}`);
            return false;
        }
    }
    
    return {
        beforeSubmit: beforeSubmit
    };
});