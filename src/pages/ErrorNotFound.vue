<template>
  <div class="wrap stack lost">
    <h1>{{ $t('notFound.title') }}</h1>
    <p>{{ $t('notFound.text') }}</p>
    <q-btn no-caps unelevated class="btn" to="/" :label="$t('notFound.home')" />
  </div>
</template>

<style scoped>
.lost {
  min-height: 100vh;
  align-content: center;
  justify-items: start;
}
</style>
