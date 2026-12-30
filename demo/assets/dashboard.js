if (window === window.top) {
  const footer = document.createElement('footer')
  footer.className = 'standalone'
  footer.innerHTML = `Unofficial concept. Not affiliated with Vercel.
    <a href="../#elastic">View samples</a>`
  document.body.append(footer)
}
