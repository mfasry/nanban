# Nanban (நண்பன்)
Posts, photos, likes, comments, follow, chat, block/report. Tamil + English. Installable web app (PWA).

## 1. GitHub-ல் இடுதல்
1. github.com > Sign up > + > New repository > பெயர் `nanban` > **Public** > Create
2. "uploading an existing file" > zip-ல் உள்ள **எல்லா files-ஐயும்** (zip-ஐ அல்ல) தேர்வு செய்து Commit
3. Settings > Pages > Source: Deploy from a branch > `main` / `(root)` > Save
4. சில நிமிடங்களில்: `https://USERNAME.github.io/nanban/`

## 2. Phone-ல் install
- Android (Chrome): link திற > ⋮ > Add to Home screen / Install app
- iPhone (Safari): link திற > Share > Add to Home Screen

## 3. உண்மையான online mode (Supabase, இலவசம்)
1. supabase.com > New project
2. SQL Editor > `schema.sql` முழுவதும் paste > Run
3. Authentication > Sign In / Providers > Email > **Confirm email** OFF (சோதனைக்கு மட்டும்)
4. Project Settings > API Keys > Project URL, **publishable** key எடுக்கவும்
5. GitHub-ல் `config.js` > ✏️ > இரண்டையும் இட்டு Commit. **secret / service_role key ஒருபோதும் இடாதீர்கள்.**

## பலருக்கு திறக்கும் முன்
- Custom SMTP அமைத்து Confirm email-ஐ மீண்டும் ON செய்யவும் (போலிக் கணக்குகளைத் தடுக்க)
- Password reset இன்னும் இல்லை
- முறையீடுகளை Supabase > Table Editor > `reports`-ல் தினமும் பார்த்து நீக்கவும்
- Privacy policy, Terms, குறைந்தபட்ச வயது விதி சேர்க்கவும்
- Free plan: 500MB database, 1GB files, ஒரு வாரம் பயன்பாடு இல்லையெனில் pause
