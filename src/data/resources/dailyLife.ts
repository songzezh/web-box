import type { ResourceCollection } from "../../types/resource";

export const dailyLifeCollection: ResourceCollection = {
  id: "daily-life",
  name: "日常生活 Daily Life",
  isPreset: true,
  categories: [
    {
      id: "daily-life-life-cat-00-日常工作台-dashboard",
      order: "00",
      name: "00 - 日常工作台 Dashboard",
      subCategories: [
        {
          id: "daily-life-life-sub-搜索与导航-search",
          name: "搜索与导航 Search",
          links: [
            {
              id: "daily-life-life-link-google",
              title: "Google",
              url: "https://www.google.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-duckduckgo",
              title: "DuckDuckGo",
              url: "https://duckduckgo.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-邮箱-email",
          name: "邮箱 Email",
          links: [
            {
              id: "daily-life-life-link-gmail",
              title: "Gmail",
              url: "https://mail.google.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-outlook",
              title: "Outlook",
              url: "https://outlook.live.com/mail/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-日历-calendar",
          name: "日历 Calendar",
          links: [
            {
              id: "daily-life-life-link-google-calendar",
              title: "Google Calendar",
              url: "https://calendar.google.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-outlook-calendar",
              title: "Outlook Calendar",
              url: "https://outlook.live.com/calendar/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-任务清单-tasks",
          name: "任务清单 Tasks",
          links: [
            {
              id: "daily-life-life-link-todoist",
              title: "Todoist",
              url: "https://www.todoist.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-microsoft-to-do",
              title: "Microsoft To Do",
              url: "https://to-do.office.com/tasks/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-笔记与收藏-notes",
          name: "笔记与收藏 Notes",
          links: [
            {
              id: "daily-life-life-link-google-keep",
              title: "Google Keep",
              url: "https://keep.google.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-notion",
              title: "Notion",
              url: "https://www.notion.so/",
              addedAt: 1795338735,
            },
          ],
        },
      ],
    },
    {
      id: "daily-life-life-cat-01-新闻与信息-news",
      order: "01",
      name: "01 - 新闻与信息 News",
      subCategories: [
        {
          id: "daily-life-life-sub-综合新闻-general-news",
          name: "综合新闻 General News",
          links: [
            {
              id: "daily-life-life-link-bbc-news",
              title: "BBC News",
              url: "https://www.bbc.com/news",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-reuters",
              title: "Reuters",
              url: "https://www.reuters.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-中文新闻-chinese-news",
          name: "中文新闻 Chinese News",
          links: [
            {
              id: "daily-life-life-link-bbc-中文",
              title: "BBC 中文",
              url: "https://www.bbc.com/zhongwen/simp",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-联合早报",
              title: "联合早报",
              url: "https://www.zaobao.com.sg/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-科技资讯-technology",
          name: "科技资讯 Technology",
          links: [
            {
              id: "daily-life-life-link-the-verge",
              title: "The Verge",
              url: "https://www.theverge.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-ars-technica",
              title: "Ars Technica",
              url: "https://arstechnica.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-商业与财经-business",
          name: "商业与财经 Business",
          links: [
            {
              id: "daily-life-life-link-financial-times",
              title: "Financial Times",
              url: "https://www.ft.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-cnbc",
              title: "CNBC",
              url: "https://www.cnbc.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-新闻聚合-aggregators",
          name: "新闻聚合 Aggregators",
          links: [
            {
              id: "daily-life-life-link-google-news",
              title: "Google News",
              url: "https://news.google.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-feedly",
              title: "Feedly",
              url: "https://feedly.com/",
              addedAt: 1795338735,
            },
          ],
        },
      ],
    },
    {
      id: "daily-life-life-cat-02-购物与消费-shopping",
      order: "02",
      name: "02 - 购物与消费 Shopping",
      subCategories: [
        {
          id: "daily-life-life-sub-综合购物-marketplaces",
          name: "综合购物 Marketplaces",
          links: [
            {
              id: "daily-life-life-link-amazon-uk",
              title: "Amazon UK",
              url: "https://www.amazon.co.uk/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-ebay-uk",
              title: "eBay UK",
              url: "https://www.ebay.co.uk/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-生活百货-home-living",
          name: "生活百货 Home & Living",
          links: [
            {
              id: "daily-life-life-link-ikea-uk",
              title: "IKEA UK",
              url: "https://www.ikea.com/gb/en/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-john-lewis",
              title: "John Lewis",
              url: "https://www.johnlewis.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-数码电器-electronics",
          name: "数码电器 Electronics",
          links: [
            {
              id: "daily-life-life-link-currys",
              title: "Currys",
              url: "https://www.currys.co.uk/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-argos",
              title: "Argos",
              url: "https://www.argos.co.uk/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-比价与优惠-deals",
          name: "比价与优惠 Deals",
          links: [
            {
              id: "daily-life-life-link-pricerunner-uk",
              title: "PriceRunner UK",
              url: "https://www.pricerunner.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-hotukdeals",
              title: "HotUKDeals",
              url: "https://www.hotukdeals.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-二手与闲置-secondhand",
          name: "二手与闲置 Secondhand",
          links: [
            {
              id: "daily-life-life-link-vinted",
              title: "Vinted",
              url: "https://www.vinted.co.uk/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-gumtree",
              title: "Gumtree",
              url: "https://www.gumtree.com/",
              addedAt: 1795338735,
            },
          ],
        },
      ],
    },
    {
      id: "daily-life-life-cat-03-财务与账单-finance",
      order: "03",
      name: "03 - 财务与账单 Finance",
      subCategories: [
        {
          id: "daily-life-life-sub-理财知识-personal-finance",
          name: "理财知识 Personal Finance",
          links: [
            {
              id: "daily-life-life-link-moneysavingexpert",
              title: "MoneySavingExpert",
              url: "https://www.moneysavingexpert.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-moneyhelper",
              title: "MoneyHelper",
              url: "https://www.moneyhelper.org.uk/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-市场行情-markets",
          name: "市场行情 Markets",
          links: [
            {
              id: "daily-life-life-link-yahoo-finance",
              title: "Yahoo Finance",
              url: "https://finance.yahoo.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-google-finance",
              title: "Google Finance",
              url: "https://www.google.com/finance/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-汇率与换算-currency",
          name: "汇率与换算 Currency",
          links: [
            {
              id: "daily-life-life-link-xe-currency",
              title: "XE Currency",
              url: "https://www.xe.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-wise-currency-converter",
              title: "Wise Currency Converter",
              url: "https://wise.com/gb/currency-converter/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-预算与记账-budgeting",
          name: "预算与记账 Budgeting",
          links: [
            {
              id: "daily-life-life-link-ynab",
              title: "YNAB",
              url: "https://www.ynab.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-goodbudget",
              title: "Goodbudget",
              url: "https://goodbudget.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-税务与公共财务-taxes",
          name: "税务与公共财务 Taxes",
          links: [
            {
              id: "daily-life-life-link-hmrc",
              title: "HMRC",
              url: "https://www.gov.uk/government/organisations/hm-revenue-customs",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-gov-uk-tax",
              title: "GOV.UK Tax",
              url: "https://www.gov.uk/browse/tax",
              addedAt: 1795338735,
            },
          ],
        },
      ],
    },
    {
      id: "daily-life-life-cat-04-出行与旅行-travel",
      order: "04",
      name: "04 - 出行与旅行 Travel",
      subCategories: [
        {
          id: "daily-life-life-sub-地图与路线-maps",
          name: "地图与路线 Maps",
          links: [
            {
              id: "daily-life-life-link-google-maps",
              title: "Google Maps",
              url: "https://www.google.com/maps",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-openstreetmap",
              title: "OpenStreetMap",
              url: "https://www.openstreetmap.org/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-公共交通-transit",
          name: "公共交通 Transit",
          links: [
            {
              id: "daily-life-life-link-national-rail",
              title: "National Rail",
              url: "https://www.nationalrail.co.uk/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-citymapper",
              title: "Citymapper",
              url: "https://citymapper.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-机票搜索-flights",
          name: "机票搜索 Flights",
          links: [
            {
              id: "daily-life-life-link-google-flights",
              title: "Google Flights",
              url: "https://www.google.com/travel/flights",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-skyscanner",
              title: "Skyscanner",
              url: "https://www.skyscanner.net/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-酒店与住宿-hotels",
          name: "酒店与住宿 Hotels",
          links: [
            {
              id: "daily-life-life-link-booking-com",
              title: "Booking.com",
              url: "https://www.booking.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-airbnb",
              title: "Airbnb",
              url: "https://www.airbnb.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-旅行攻略-guides",
          name: "旅行攻略 Guides",
          links: [
            {
              id: "daily-life-life-link-lonely-planet",
              title: "Lonely Planet",
              url: "https://www.lonelyplanet.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-wikivoyage",
              title: "Wikivoyage",
              url: "https://en.wikivoyage.org/",
              addedAt: 1795338735,
            },
          ],
        },
      ],
    },
    {
      id: "daily-life-life-cat-05-生活服务-life-services",
      order: "05",
      name: "05 - 生活服务 Life Services",
      subCategories: [
        {
          id: "daily-life-life-sub-天气与空气-weather",
          name: "天气与空气 Weather",
          links: [
            {
              id: "daily-life-life-link-met-office",
              title: "Met Office",
              url: "https://www.metoffice.gov.uk/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-bbc-weather",
              title: "BBC Weather",
              url: "https://www.bbc.co.uk/weather",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-餐饮与食谱-food",
          name: "餐饮与食谱 Food",
          links: [
            {
              id: "daily-life-life-link-bbc-good-food",
              title: "BBC Good Food",
              url: "https://www.bbcgoodfood.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-serious-eats",
              title: "Serious Eats",
              url: "https://www.seriouseats.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-本地生活-local",
          name: "本地生活 Local",
          links: [
            {
              id: "daily-life-life-link-google-maps-explore",
              title: "Google Maps Explore",
              url: "https://www.google.com/maps",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-yelp",
              title: "Yelp",
              url: "https://www.yelp.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-家居与维修-home",
          name: "家居与维修 Home",
          links: [
            {
              id: "daily-life-life-link-which",
              title: "Which?",
              url: "https://www.which.co.uk/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-checkatrade",
              title: "Checkatrade",
              url: "https://www.checkatrade.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-邮寄与快递-delivery",
          name: "邮寄与快递 Delivery",
          links: [
            {
              id: "daily-life-life-link-royal-mail",
              title: "Royal Mail",
              url: "https://www.royalmail.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-parcel2go",
              title: "Parcel2Go",
              url: "https://www.parcel2go.com/",
              addedAt: 1795338735,
            },
          ],
        },
      ],
    },
    {
      id: "daily-life-life-cat-06-学习与阅读-learning",
      order: "06",
      name: "06 - 学习与阅读 Learning",
      subCategories: [
        {
          id: "daily-life-life-sub-百科与知识-reference",
          name: "百科与知识 Reference",
          links: [
            {
              id: "daily-life-life-link-wikipedia",
              title: "Wikipedia",
              url: "https://www.wikipedia.org/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-britannica",
              title: "Britannica",
              url: "https://www.britannica.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-在线课程-courses",
          name: "在线课程 Courses",
          links: [
            {
              id: "daily-life-life-link-coursera",
              title: "Coursera",
              url: "https://www.coursera.org/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-edx",
              title: "edX",
              url: "https://www.edx.org/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-语言学习-languages",
          name: "语言学习 Languages",
          links: [
            {
              id: "daily-life-life-link-duolingo",
              title: "Duolingo",
              url: "https://www.duolingo.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-cambridge-dictionary",
              title: "Cambridge Dictionary",
              url: "https://dictionary.cambridge.org/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-图书与阅读-books",
          name: "图书与阅读 Books",
          links: [
            {
              id: "daily-life-life-link-goodreads",
              title: "Goodreads",
              url: "https://www.goodreads.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-project-gutenberg",
              title: "Project Gutenberg",
              url: "https://www.gutenberg.org/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-公开知识-open-learning",
          name: "公开知识 Open Learning",
          links: [
            {
              id: "daily-life-life-link-khan-academy",
              title: "Khan Academy",
              url: "https://www.khanacademy.org/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-openlearn",
              title: "OpenLearn",
              url: "https://www.open.edu/openlearn/",
              addedAt: 1795338735,
            },
          ],
        },
      ],
    },
    {
      id: "daily-life-life-cat-07-娱乐与兴趣-entertainment",
      order: "07",
      name: "07 - 娱乐与兴趣 Entertainment",
      subCategories: [
        {
          id: "daily-life-life-sub-影视-movies-tv",
          name: "影视 Movies & TV",
          links: [
            {
              id: "daily-life-life-link-imdb",
              title: "IMDb",
              url: "https://www.imdb.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-letterboxd",
              title: "Letterboxd",
              url: "https://letterboxd.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-视频-video",
          name: "视频 Video",
          links: [
            {
              id: "daily-life-life-link-youtube",
              title: "YouTube",
              url: "https://www.youtube.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-vimeo",
              title: "Vimeo",
              url: "https://vimeo.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-音乐-music",
          name: "音乐 Music",
          links: [
            {
              id: "daily-life-life-link-spotify",
              title: "Spotify",
              url: "https://open.spotify.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-soundcloud",
              title: "SoundCloud",
              url: "https://soundcloud.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-播客-podcasts",
          name: "播客 Podcasts",
          links: [
            {
              id: "daily-life-life-link-apple-podcasts",
              title: "Apple Podcasts",
              url: "https://podcasts.apple.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-pocket-casts",
              title: "Pocket Casts",
              url: "https://pocketcasts.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-游戏-games",
          name: "游戏 Games",
          links: [
            {
              id: "daily-life-life-link-steam",
              title: "Steam",
              url: "https://store.steampowered.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-ign",
              title: "IGN",
              url: "https://www.ign.com/",
              addedAt: 1795338735,
            },
          ],
        },
      ],
    },
    {
      id: "daily-life-life-cat-08-健康与运动-health",
      order: "08",
      name: "08 - 健康与运动 Health",
      subCategories: [
        {
          id: "daily-life-life-sub-健康资讯-health-info",
          name: "健康资讯 Health Info",
          links: [
            {
              id: "daily-life-life-link-nhs",
              title: "NHS",
              url: "https://www.nhs.uk/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-medlineplus",
              title: "MedlinePlus",
              url: "https://medlineplus.gov/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-运动健身-fitness",
          name: "运动健身 Fitness",
          links: [
            {
              id: "daily-life-life-link-strava",
              title: "Strava",
              url: "https://www.strava.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-nike-training-club",
              title: "Nike Training Club",
              url: "https://www.nike.com/ntc-app",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-心理健康-wellbeing",
          name: "心理健康 Wellbeing",
          links: [
            {
              id: "daily-life-life-link-mind",
              title: "Mind",
              url: "https://www.mind.org.uk/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-mental-health-foundation",
              title: "Mental Health Foundation",
              url: "https://www.mentalhealth.org.uk/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-健康饮食-nutrition",
          name: "健康饮食 Nutrition",
          links: [
            {
              id: "daily-life-life-link-british-nutrition-foundation",
              title: "British Nutrition Foundation",
              url: "https://www.nutrition.org.uk/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-nhs-eat-well",
              title: "NHS Eat Well",
              url: "https://www.nhs.uk/live-well/eat-well/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-户外运动-outdoors",
          name: "户外运动 Outdoors",
          links: [
            {
              id: "daily-life-life-link-alltrails",
              title: "AllTrails",
              url: "https://www.alltrails.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-komoot",
              title: "Komoot",
              url: "https://www.komoot.com/",
              addedAt: 1795338735,
            },
          ],
        },
      ],
    },
    {
      id: "daily-life-life-cat-09-社交与沟通-communication",
      order: "09",
      name: "09 - 社交与沟通 Communication",
      subCategories: [
        {
          id: "daily-life-life-sub-即时通讯-messaging",
          name: "即时通讯 Messaging",
          links: [
            {
              id: "daily-life-life-link-whatsapp-web",
              title: "WhatsApp Web",
              url: "https://web.whatsapp.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-telegram-web",
              title: "Telegram Web",
              url: "https://web.telegram.org/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-社交网络-social-networks",
          name: "社交网络 Social Networks",
          links: [
            {
              id: "daily-life-life-link-instagram",
              title: "Instagram",
              url: "https://www.instagram.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-facebook",
              title: "Facebook",
              url: "https://www.facebook.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-兴趣社区-communities",
          name: "兴趣社区 Communities",
          links: [
            {
              id: "daily-life-life-link-reddit",
              title: "Reddit",
              url: "https://www.reddit.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-quora",
              title: "Quora",
              url: "https://www.quora.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-远程会议-video-meetings",
          name: "远程会议 Video Meetings",
          links: [
            {
              id: "daily-life-life-link-google-meet",
              title: "Google Meet",
              url: "https://meet.google.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-zoom",
              title: "Zoom",
              url: "https://zoom.us/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-专业社交-professional",
          name: "专业社交 Professional",
          links: [
            {
              id: "daily-life-life-link-linkedin",
              title: "LinkedIn",
              url: "https://www.linkedin.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-meetup",
              title: "Meetup",
              url: "https://www.meetup.com/",
              addedAt: 1795338735,
            },
          ],
        },
      ],
    },
    {
      id: "daily-life-life-cat-10-实用工具-utilities",
      order: "10",
      name: "10 - 实用工具 Utilities",
      subCategories: [
        {
          id: "daily-life-life-sub-文件与云盘-cloud-storage",
          name: "文件与云盘 Cloud Storage",
          links: [
            {
              id: "daily-life-life-link-google-drive",
              title: "Google Drive",
              url: "https://drive.google.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-dropbox",
              title: "Dropbox",
              url: "https://www.dropbox.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-文档协作-documents",
          name: "文档协作 Documents",
          links: [
            {
              id: "daily-life-life-link-google-docs",
              title: "Google Docs",
              url: "https://docs.google.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-microsoft-365",
              title: "Microsoft 365",
              url: "https://www.microsoft365.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-翻译-translation",
          name: "翻译 Translation",
          links: [
            {
              id: "daily-life-life-link-google-translate",
              title: "Google Translate",
              url: "https://translate.google.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-deepl",
              title: "DeepL",
              url: "https://www.deepl.com/translator",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-图片与设计-design",
          name: "图片与设计 Design",
          links: [
            {
              id: "daily-life-life-link-canva",
              title: "Canva",
              url: "https://www.canva.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-photopea",
              title: "Photopea",
              url: "https://www.photopea.com/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-安全与隐私-security",
          name: "安全与隐私 Security",
          links: [
            {
              id: "daily-life-life-link-have-i-been-pwned",
              title: "Have I Been Pwned",
              url: "https://haveibeenpwned.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-bitwarden",
              title: "Bitwarden",
              url: "https://bitwarden.com/",
              addedAt: 1795338735,
            },
          ],
        },
      ],
    },
    {
      id: "daily-life-life-cat-11-公共服务与归档-services-archive",
      order: "11",
      name: "11 - 公共服务与归档 Services & Archive",
      subCategories: [
        {
          id: "daily-life-life-sub-政府与证件-government",
          name: "政府与证件 Government",
          links: [
            {
              id: "daily-life-life-link-gov-uk",
              title: "GOV.UK",
              url: "https://www.gov.uk/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-gov-uk-passport",
              title: "GOV.UK Passport",
              url: "https://www.gov.uk/browse/abroad/passports",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-权益与消费者-consumer-rights",
          name: "权益与消费者 Consumer Rights",
          links: [
            {
              id: "daily-life-life-link-citizens-advice",
              title: "Citizens Advice",
              url: "https://www.citizensadvice.org.uk/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-citizens-advice-consumer",
              title: "Citizens Advice Consumer",
              url: "https://www.citizensadvice.org.uk/consumer/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-求职与职业-careers",
          name: "求职与职业 Careers",
          links: [
            {
              id: "daily-life-life-link-indeed-uk",
              title: "Indeed UK",
              url: "https://uk.indeed.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-reed",
              title: "Reed",
              url: "https://www.reed.co.uk/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-稍后阅读-read-later",
          name: "稍后阅读 Read Later",
          links: [
            {
              id: "daily-life-life-link-instapaper",
              title: "Instapaper",
              url: "https://www.instapaper.com/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-raindrop-io",
              title: "Raindrop.io",
              url: "https://raindrop.io/",
              addedAt: 1795338735,
            },
          ],
        },
        {
          id: "daily-life-life-sub-资料与网页存档-web-archives",
          name: "资料与网页存档 Web Archives",
          links: [
            {
              id: "daily-life-life-link-internet-archive",
              title: "Internet Archive",
              url: "https://archive.org/",
              addedAt: 1795338735,
            },
            {
              id: "daily-life-life-link-wayback-machine",
              title: "Wayback Machine",
              url: "https://web.archive.org/",
              addedAt: 1795338735,
            },
          ],
        },
      ],
    },
  ],
};
