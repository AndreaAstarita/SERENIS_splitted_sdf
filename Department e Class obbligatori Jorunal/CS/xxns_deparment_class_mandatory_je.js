/**
 * @NApiVersion 2.1
 * @NScriptType ClientScript
 */
define(['N/record', 'N/ui/dialog', 'N/currentRecord'], (record, dialog, currentRecord) => {
    
    // Configurazione: inserisci qui le tipologie di conto da controllare
    const ACCOUNT_TYPES_TO_CHECK = [
        'Expense',
        'Other Expense',
        'Income',
        'Other Income'
    ];
    
    // Tipologie di conto per cui è obbligatoria solo la Class (no Department)
    const CLASS_ONLY_ACCOUNT_TYPES = [
        'Income',
        'Other Income'
    ];
    
    // Cache per evitare chiamate ripetute al server
    const accountTypeCache = {};
    
    /**
     * Validazione al salvataggio del record
     */
    function saveRecord(context) {
        const currentRec = context.currentRecord;
        const lineCount = currentRec.getLineCount({ sublistId: 'line' });
        const errorsFound = [];
        
        console.log('Save validation started - checking ' + lineCount + ' lines');
        
        for (let i = 0; i < lineCount; i++) {
            const accountId = currentRec.getSublistValue({
                sublistId: 'line',
                fieldId: 'account',
                line: i
            });
            
            if (shouldCheckAccount(accountId)) {
                const accountType = getAccountType(accountId);
                const isClassOnly = CLASS_ONLY_ACCOUNT_TYPES.includes(accountType);
                
                const department = currentRec.getSublistValue({
                    sublistId: 'line',
                    fieldId: 'department',
                    line: i
                });
                
                const classValue = currentRec.getSublistValue({
                    sublistId: 'line',
                    fieldId: 'class',
                    line: i
                });
                
                const accountText = currentRec.getSublistText({
                    sublistId: 'line',
                    fieldId: 'account',
                    line: i
                }) || accountId;
                
                const missingFields = [];
                
                if (!classValue) {
                    missingFields.push('Class');
                }
                
                if (!isClassOnly && !department) {
                    missingFields.push('Department');
                }
                
                if (missingFields.length > 0) {
                    errorsFound.push({
                        line: i + 1,
                        account: accountText,
                        missing: missingFields.join(' e ')
                    });
                }
            }
        }
        
        if (errorsFound.length > 0) {
            let errorMessage = 'Impossibile salvare. Campi mancanti:\n\n';
            
            errorsFound.forEach(err => {
                errorMessage += '• Riga ' + err.line + ' (Conto: ' + err.account + '): manca ' + err.missing + '\n';
            });
            
            dialog.alert({
                title: 'Errore Validazione',
                message: errorMessage
            });
            
            return false; // Blocca il salvataggio
        }
        
        return true; // Permetti il salvataggio
    }
    
    /**
     * Validazione quando si aggiunge una riga alla sublist
     */
    function validateLine(context) {
        const currentRec = context.currentRecord;
        const sublistId = context.sublistId;
        
        // Esegui solo sulla sublist 'line'
        if (sublistId !== 'line') {
            return true;
        }
        
        const accountId = currentRec.getCurrentSublistValue({
            sublistId: 'line',
            fieldId: 'account'
        });
        
        if (!accountId || !shouldCheckAccount(accountId)) {
            return true; // Non controllare questo account
        }
        
        const accountType = getAccountType(accountId);
        const isClassOnly = CLASS_ONLY_ACCOUNT_TYPES.includes(accountType);
        
        const department = currentRec.getCurrentSublistValue({
            sublistId: 'line',
            fieldId: 'department'
        });
        
        const classValue = currentRec.getCurrentSublistValue({
            sublistId: 'line',
            fieldId: 'class'
        });
        
        const accountText = currentRec.getCurrentSublistText({
            sublistId: 'line',
            fieldId: 'account'
        }) || accountId;
        
        const missingFields = [];
        
        if (!classValue) {
            missingFields.push('Class');
        }
        
        if (!isClassOnly && !department) {
            missingFields.push('Department');
        }
        
        if (missingFields.length > 0) {
            const message = 'Conto: ' + accountText + '\n\nCampo obbligatorio mancante: ' + missingFields.join(' e ') + 
                          '\n\nCompilare prima di salvare la riga.';
            
            dialog.alert({
                title: 'Campo Obbligatorio',
                message: message
            });
            
            return false; // Blocca l'aggiunta della riga
        }
        
        return true; // Permetti l'aggiunta della riga
    }
    
    /**
     * Ottiene la tipologia dell'account (con cache)
     */
    function getAccountType(accountId) {
        if (!accountId) {
            return null;
        }
        
        // Controlla la cache
        if (accountTypeCache[accountId]) {
            return accountTypeCache[accountId];
        }
        
        try {
            const accountRecord = record.load({
                type: record.Type.ACCOUNT,
                id: accountId,
                isDynamic: false
            });
            
            const accountType = accountRecord.getText({ fieldId: 'accttype' });
            
            // Salva in cache
            accountTypeCache[accountId] = accountType;
            
            console.log('Account Type loaded: ' + accountId + ' = ' + accountType);
            
            return accountType;
            
        } catch (e) {
            console.error('Error loading account type: ' + accountId + ' - ' + e.message);
            return null;
        }
    }
    
    /**
     * Verifica se l'account deve essere controllato
     */
    function shouldCheckAccount(accountId) {
        if (!accountId || ACCOUNT_TYPES_TO_CHECK.length === 0) {
            return false;
        }
        
        const accountType = getAccountType(accountId);
        return accountType && ACCOUNT_TYPES_TO_CHECK.includes(accountType);
    }
    
    return {
        saveRecord: saveRecord,
        validateLine: validateLine
    };
});