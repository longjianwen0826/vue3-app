<script setup>
</script>

<template>
  <div class="app">
    <nav>
      <router-link to="/" class="nav-link" exact-active-class="active">首页</router-link>
      <router-link to="/about" class="nav-link" active-class="active">记录</router-link>
    </nav>
    <main>
      <router-view />
    </main>
  </div>
</template>

<style scoped>
.app {
  min-height: 100vh;
  background: #f7f8fa;
}
nav {
  display: flex;
  gap: 12px;
  padding: 14px 24px;
  background: #fff;
  border-bottom: 1px solid #e5e7eb;
}
.nav-link {
  color: #333;
  text-decoration: none;
  padding: 6px 16px;
  border-radius: 6px;
}
.nav-link:hover {
  background: #f0f0f0;
}
.nav-link.active {
  color: #fff;
  background: #42b883;
}
main {
  padding: 8px;
}
</style>
