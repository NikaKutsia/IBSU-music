        tailwind.config = {
            darkMode: 'class',
            theme: {
                extend: {
                    fontFamily: {
                        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
                    },
                    colors: {
                        emerald: { 200: '#d6e6f8', 300: '#a9c8ee', 400: '#74a9e8', 500: '#1456a6', 600: '#0f447f', 950: '#08162b' },
                        studio: { 950: 'rgb(var(--s950) / <alpha-value>)',900: 'rgb(var(--s900) / <alpha-value>)',850: 'rgb(var(--s850) / <alpha-value>)',800: 'rgb(var(--s800) / <alpha-value>)',700: 'rgb(var(--s700) / <alpha-value>)' },
                        zinc: { 50: 'rgb(var(--z50) / <alpha-value>)',100: 'rgb(var(--z100) / <alpha-value>)',200: 'rgb(var(--z200) / <alpha-value>)',300: 'rgb(var(--z300) / <alpha-value>)',400: 'rgb(var(--z400) / <alpha-value>)',500: 'rgb(var(--z500) / <alpha-value>)',600: 'rgb(var(--z600) / <alpha-value>)',700: 'rgb(var(--z700) / <alpha-value>)',800: 'rgb(var(--z800) / <alpha-value>)' }
                    }
                }
            }
        }