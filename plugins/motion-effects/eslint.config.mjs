import antfu from '@antfu/eslint-config'

export default antfu({
  vue: true,
  typescript: true,
  stylistic: false,
  ignores: [
    '**/dist/**',
    '**/.vitepress/cache/**',
    '**/.vitepress/dist/**',
    'docs/public/**',
    'packages/icons/src/lottie/player.js'
  ],
  rules: {
    'no-console': 'off',
    'no-unmodified-loop-condition': 'off',
    'one-var': 'off',
    'prefer-exponentiation-operator': 'off',
    'prefer-template': 'off',
    'import/consistent-type-specifier-style': 'off',
    'import/first': 'off',
    'ts/ban-ts-comment': 'off',
    'ts/no-use-before-define': 'off',
    'ts/consistent-type-definitions': 'off',
    'ts/consistent-type-imports': 'off',
    'ts/method-signature-style': 'off',
    'node/prefer-global/process': 'off',
    'test/prefer-lowercase-title': 'off',
    'vue/multi-word-component-names': 'off',
    'vue/singleline-html-element-content-newline': 'off',
    'vue/multiline-html-element-content-newline': 'off',
    'vue/html-closing-bracket-spacing': 'off',
    'vue/max-attributes-per-line': 'off',
    'vue/html-self-closing': 'off',
    'vue/attributes-order': 'off',
    'vue/custom-event-name-casing': 'off',
    'vue/prefer-separate-static-class': 'off',
    'vue/define-macros-order': 'off',
    'vue/require-valid-default-prop': 'off',
    'perfectionist/sort-imports': 'off',
    'perfectionist/sort-named-imports': 'off',
    'perfectionist/sort-named-exports': 'off',
    'perfectionist/sort-exports': 'off',
    'unicorn/prefer-number-properties': 'off',
    'unicorn/no-new-array': 'off',
    'unicorn/number-literal-case': 'off',
    'regexp/no-unused-capturing-group': 'off',
    'regexp/no-super-linear-backtracking': 'off',
    'regexp/use-ignore-case': 'off',
    'regexp/prefer-w': 'off',
    'regexp/strict': 'off',
    'regexp/no-useless-non-capturing-group': 'off',
    'e18e/prefer-timer-args': 'off',
    'e18e/prefer-includes': 'off',
    'unused-imports/no-unused-vars': 'warn'
  }
},
{
  files: ['docs/tests/**/*.mjs'],
  rules: {
    // 文档站的测试用 Node 自带的 node:test（不另装 vitest）。它没有全局的 test，必须 import
    'test/no-import-node-test': 'off'
  }
})
