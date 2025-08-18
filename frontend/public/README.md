# Public Assets

This directory contains the public assets for the Social Network application.

## Favicon Files

The application now uses modern favicon formats that provide better compatibility and scalability:

### Current Favicon Files:
- `favicon.svg` - **Primary favicon** - Modern SVG format that scales perfectly at any size
- `favicon.ico` - **Fallback favicon** - ICO format for older browser compatibility
- `site.webmanifest` - Web app manifest for PWA support
- `robots.txt` - SEO robots configuration
- `sitemap.xml` - SEO sitemap

### Why This Approach is Better:
- **SVG favicons** scale perfectly at any size (16x16, 32x32, 180x180, 192x192, 512x512, etc.)
- **No need for multiple PNG files** - one SVG file covers all sizes
- **Better performance** - smaller file sizes
- **Modern browser support** - all current browsers support SVG favicons
- **No 404 errors** - all referenced files exist and are valid

## How to Customize Your Favicon

1. **Replace the SVG favicon** - Edit `favicon.svg` with your own design
2. **Update the ICO file** - Replace `favicon.ico` with your own icon
3. **Customize colors** - Modify the gradient colors in the SVG file
4. **Test the application** - Verify favicons display correctly across all browsers

## Favicon Customization Tools

You can use these tools to create custom favicons:
- [Figma](https://figma.com/) - Design your own SVG favicon
- [Inkscape](https://inkscape.org/) - Free SVG editor
- [Favicon.io](https://favicon.io/) - Generate ICO files from images
- [RealFaviconGenerator](https://realfavicongenerator.net/) - Advanced favicon generation

## Notes

- **SVG favicons** are the modern standard and provide the best quality at all sizes
- **ICO files** provide fallback support for older browsers
- **No PNG files needed** - SVG scales perfectly for all use cases
- **Better performance** - smaller file sizes and no multiple image requests
- **Future-proof** - SVG is the web standard for scalable graphics
