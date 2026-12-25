        tailwind.config = {
            darkMode: 'class',
            theme: {
                extend: {
                    fontFamily: {
                        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
                    },
                    colors: {
                        emerald: { 200: '#cfe8d7', 300: '#a3d4b3', 400: '#72bd8c', 500: '#4fa470', 600: '#3f865b', 950: '#0c2415' },
                        studio: { 950: 'rgb(var(--s950) / <alpha-value>)',900: 'rgb(var(--s900) / <alpha-value>)',850: 'rgb(var(--s850) / <alpha-value>)',800: 'rgb(var(--s800) / <alpha-value>)',700: 'rgb(var(--s700) / <alpha-value>)' },
                        zinc: { 50: 'rgb(var(--z50) / <alpha-value>)',100: 'rgb(var(--z100) / <alpha-value>)',200: 'rgb(var(--z200) / <alpha-value>)',300: 'rgb(var(--z300) / <alpha-value>)',400: 'rgb(var(--z400) / <alpha-value>)',500: 'rgb(var(--z500) / <alpha-value>)',600: 'rgb(var(--z600) / <alpha-value>)',700: 'rgb(var(--z700) / <alpha-value>)',800: 'rgb(var(--z800) / <alpha-value>)' }
                    }
                }
            }
        }