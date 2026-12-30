const routes = [
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      { path: '', component: () => import('@/pages/HomePage.vue') },
      { path: 'body', component: () => import('@/pages/BodyPage.vue') },
      { path: 'trail', component: () => import('@/pages/TrailPage.vue') },
      { path: 'spirit', component: () => import('@/pages/SpiritPage.vue') },
      { path: 'sleep', component: () => import('@/pages/SleepPage.vue') },
      { path: 'mind', component: () => import('@/pages/MindPage.vue') },
      { path: 'me', component: () => import('@/pages/ProfilePage.vue') },
    ],
  },
  {
    path: '/',
    component: () => import('@/layouts/PlainLayout.vue'),
    children: [
      { path: 'day/:day(\\d+)', component: () => import('@/pages/DayPage.vue') },
      { path: 'exercises/:id', component: () => import('@/pages/ExercisePage.vue') },
      { path: 'mind', component: () => import('@/pages/MindPage.vue') },
      { path: 'memory', component: () => import('@/pages/MemoryPage.vue') },
      { path: 'test', component: () => import('@/pages/TestPage.vue') },
      { path: 'settings', component: () => import('@/pages/SettingsPage.vue') },
      { path: 'about', component: () => import('@/pages/AboutPage.vue') },
      { path: 'welcome', component: () => import('@/pages/WelcomePage.vue') },
      { path: 'train', component: () => import('@/pages/PlayerPage.vue') },
      { path: 'finish', component: () => import('@/pages/FinishPage.vue') },
    ],
  },
  // Always leave this as last one
  { path: '/:catchAll(.*)*', component: () => import('@/pages/ErrorNotFound.vue') },
]

export default routes
