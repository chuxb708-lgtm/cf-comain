import 'vuetify/styles'
import '@mdi/font/css/materialdesignicons.css'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'

const cfTheme = {
  dark: false,
  colors: {
    background: '#F7F8FA',
    surface: '#FFFFFF',
    'surface-variant': '#F2F3F5',
    primary: '#F38020',
    'primary-darken-1': '#D96E15',
    secondary: '#1F2937',
    'secondary-darken-1': '#111827',
    success: '#059669',
    warning: '#D97706',
    error: '#DC2626',
    info: '#2563EB',
    'on-background': '#1F2937',
    'on-surface': '#1F2937',
  },
}

export default createVuetify({
  components,
  directives,
  theme: {
    defaultTheme: 'cfTheme',
    themes: { cfTheme },
  },
  defaults: {
    VCard: { elevation: 0, border: true, rounded: 'lg' },
    VBtn: { rounded: 'lg', variant: 'flat' },
    VTextField: { variant: 'outlined', density: 'comfortable', color: 'primary', rounded: 'lg' },
    VTextarea: { variant: 'outlined', density: 'comfortable', color: 'primary', rounded: 'lg' },
    VSelect: { variant: 'outlined', density: 'comfortable', color: 'primary', rounded: 'lg' },
  },
})
