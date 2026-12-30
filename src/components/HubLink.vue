<template>
  <!-- обратно към Game Book Hub (блокът „Apps“); скриптът му е в index.html -->
  <gbh-hub-link :key="locale" to="apps" full :lang="locale"></gbh-hub-link>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

const { locale } = useI18n()
</script>
