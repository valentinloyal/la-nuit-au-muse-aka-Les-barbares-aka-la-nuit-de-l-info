export const numberFormat = new Intl.NumberFormat('fr-FR')
export const percentFormat = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 3 })
export const displayDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
