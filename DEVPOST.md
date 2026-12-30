# FitCheck Closet

**Tagline:** Try on individual pieces and see how they work together as a complete outfit.

**Track:** Styling & Wardrobe

## Inspiration
Online product photos usually show one garment at a time. It's still hard to tell whether a jacket and a pair of trousers will look good together on you. FitCheck Closet puts those pieces into one fitting-room flow, from a single garment to a complete outfit.

## What it does
- Lets shoppers upload a full-length photo or use a sample adult photo.
- Offers six sample garments and accepts uploaded garment images or direct product image links.
- Uses Clothsy AI to preview garments and build up to three complete outfits per run.
- Shows the expected credit cost and requests consent before starting.
- Provides an accessible before/after comparison slider and downloadable PNG outfit cards.
- Gives retailers a small embeddable "Try it on" button that opens the fitting room with their product selected.
- Includes a zero-credit demo that replays real, saved Clothsy results.

## How we built it
The frontend uses React, Vite, and responsive CSS. An Express server connects to the Clothsy AI API and keeps the API key on the server. The server uploads images, starts asynchronous try-on jobs, polls for completion, and stores successful results.

To build an outfit, Clothsy first applies the top. FitCheck uploads that result as the input for a second Clothsy try-on that applies the bottom. Dresses use a single try-on. A content-based cache reuses previous results, and idempotency keys prevent duplicate jobs. A persistent budget limits live try-ons. If a try-on fails, the remaining new try-ons in that run are stopped.

We verified the flow with two real Clothsy generations: a cropped denim jacket on the sample adult photo, followed by black wide-leg trousers applied to the jacket result. The demo's individual trousers card reuses the complete outfit image and labels that reuse, saving an additional generation.

## Challenges
Generating several outfits can consume credits quickly because each garment and each combination may require a separate call. We addressed this by chaining results only when needed, caching results, and showing a cost estimate before each run. The app also handles asynchronous generation and service errors without requiring users to start a new job just to check on an existing one.

## Impact
FitCheck gives shoppers and stylists a quicker way to compare combinations and gives smaller fashion retailers an embeddable virtual fitting room. Helping people understand how pieces work together could make online shopping decisions more confident and reduce avoidable returns; this impact has not yet been measured with users.

## What's next
Test the experience with shoppers, add saved wardrobes, and support more garment categories.

## Testing instructions
No login is required for the public demo. Keep the preselected denim jacket and black trousers, check the consent box, choose **Review my fit check**, and then **Start demo**. Drag the comparison sliders and download an outfit card. Visit **For retailers** to try the embedded button.

The public demo replays saved Clothsy results and does not generate new try-ons for uploaded photos. Other selections display clearly labeled sample results or placeholders. The full live application can be run locally by supplying your own server-side Clothsy API key, as described in README.md.

## Screenshots
- screenshots/01-home-desktop.jpg
- screenshots/02-home-mobile.jpg
- screenshots/03-demo-results.jpg
- screenshots/04-retailer-widget.jpg
- screenshots/05-zero-credit-review.jpg
- screenshots/06-mobile-outfit.jpg

## Video title
FitCheck Closet — Virtual Outfit Try-On with Clothsy AI

## Video description
See how FitCheck Closet combines individual Clothsy AI try-ons into a complete outfit, compares the result with your original photo, creates a downloadable outfit card, and adds a fitting room to retailer product pages. The walkthrough uses saved Clothsy results in zero-credit demo mode. Try-on images are visual previews; actual fit and drape may differ.

Narration is AI-generated (synthetic English voice). Background music and transition sound effects were created for this video.

## Links
- Source code: https://github.com/dongzhiran39-bit/fitcheck-closet
- Public demo: https://dongzhiran39-bit.github.io/fitcheck-closet/
- Public video: to be added after uploading to YouTube or Vimeo

## Built with
React, Vite, Node.js, Express, Clothsy AI, HTML Canvas
