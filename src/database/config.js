require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';
const allowPublicKeyRetrieval =
  process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true' ||
  (!isProduction && process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL !== 'false');

const common = {
  username: process.env.DB_USERNAME || 'erp_user',
  password: process.env.DB_PASSWORD ?? 'change_me_in_production',
  database: process.env.DB_NAME || 'erp_level1',
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  dialect: 'mysql',
  dialectOptions: {
    allowPublicKeyRetrieval,
  },
  logging: process.env.DB_LOGGING === 'true' ? console.log : false,
  define: {
    underscored: true,
    timestamps: true,
  },
};

module.exports = {
  development: common,
  test: {
    dialect: 'sqlite',
    storage: ':memory:',
    logging: false,
    define: {
      underscored: true,
      timestamps: true,
    },
  },
  production: {
    ...common,
    pool: {
      max: 20,
      min: 2,
      acquire: 30000,
      idle: 10000,
    },
  },
};
