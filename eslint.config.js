import js from '@eslint/js'
import ts from 'typescript-eslint'
import react from 'eslint-plugin-react'
import hooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
export default [
 {files:['web/src/**/*.{js,jsx}'],languageOptions:{globals:globals.browser,parserOptions:{ecmaFeatures:{jsx:true}}},plugins:{react,'react-hooks':hooks},rules:{...js.configs.recommended.rules,'react/jsx-uses-vars':'error','react/jsx-key':'error','react-hooks/rules-of-hooks':'error'}},
 {files:['backend/src/**/*.ts'],languageOptions:{parser:ts.parser,globals:globals.node},plugins:{'@typescript-eslint':ts.plugin},rules:{'@typescript-eslint/no-unused-vars':['error',{argsIgnorePattern:'^_',varsIgnorePattern:'^_',ignoreRestSiblings:true}],'no-unreachable':'error'}}
]
