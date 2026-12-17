// Fantasy ratings, budgets and supplier options are game settings.
export const badge = id => 'assets/logos/grid-' + id + (id === 'rb' ? '.avif' : '.png');

export const EXTRA_TEAMS = [
  ['alpine', 'BWT Alpine', 'ALP', '#2497ff', 'Enstone', 'UK', 5, 'mercedes'],
  ['rb', 'Visa Cash App Racing Bulls', 'VCB', '#7399ff', 'Faenza', 'Italy', 5, 'redbullford'],
  ['lamborghini', 'Lamborghini Squadra Corse', 'LAM', '#ffc400', 'Sant’Agata Bolognese', 'Italy', 5, 'lamborghini'],
  ['koenigsegg', 'Koenigsegg', 'KOE', '#ff872e', 'Ängelholm', 'Sweden', 5, 'koenigsegg'],
  ['toyota', 'Toyota Gazoo Racing', 'TOY', '#eb0a1e', 'Cologne', 'Germany', 5, 'toyota'],
  ['ford', 'Ford Racing', 'FOR', '#368aff', 'Dearborn', 'USA', 5, 'ford'],
  ['jaguar', 'Jaguar Racing', 'JAG', '#17a079', 'Coventry', 'UK', 4, 'mercedes'],
  ['lotus', 'Team Lotus', 'LOT', '#ffdb00', 'Hethel', 'UK', 4, 'renault'],
  ['nissan', 'Nissan NISMO', 'NIS', '#e13452', 'Yokohama', 'Japan', 4, 'nissan'],
  ['bugatti', 'Bugatti', 'BUG', '#42befe', 'Molsheim', 'France', 5, 'audi'],
  ['maserati', 'Maserati Corse', 'MAS', '#6983ff', 'Modena', 'Italy', 4, 'ferrari'],
  ['hyundai', 'Hyundai N', 'HYU', '#99cdf5', 'Seoul', 'South Korea', 4, 'hyundai'],
  ['bentley', 'Bentley Motorsport', 'BEN', '#45ac87', 'Crewe', 'UK', 4, 'audi'],
  ['mazda', 'Mazda Motorsport', 'MAZ', '#ce3b51', 'Hiroshima', 'Japan', 4, 'toyota'],
  ['pagani', 'Pagani', 'PAG', '#a1c2db', 'San Cesario sul Panaro', 'Italy', 5, 'mercedes']
].map(([id, name, short, color, hq, country, carPower, pu]) => ({
  id, name, short, color, hq, hqFull: hq + ', ' + country, carPower, pu,
  works: false, aiTier: carPower === 5 ? 2 : 3,
  logo: id === 'alpine' ? 'https://upload.wikimedia.org/wikipedia/commons/3/32/Alpine_logo.png'
      : id === 'rb' ? 'https://media.formula1.com/image/upload/c_fit%2Ch_256/q_auto/v1740000001/common/f1/2025/racingbulls/2025racingbullslogowhite.webp'
      : badge(id),
  logoBg: id === 'rb' ? '#14389c' : '#ffffff',
  wellBg: id === 'rb' ? '#14389c' : '#ffffff'
}));

export const EXTRA_ENGINES = [
  ['bmw', 'BMW M', 89, 85, 3.7],
  ['toyota', 'Toyota', 87, 92, 3.6],
  ['renault', 'Renault', 84, 88, 3.2],
  ['ford', 'Ford Performance', 90, 83, 3.8],
  ['lamborghini', 'Lamborghini', 93, 77, 4.1],
  ['koenigsegg', 'Koenigsegg', 95, 74, 4.3],
  ['nissan', 'Nissan NISMO', 86, 87, 3.4],
  ['hyundai', 'Hyundai N', 82, 91, 3.1]
].map(([id, name, performance, durability, cost]) => ({
  id, name, performance, durability, cost, logo: badge(id), wellBg: '#ffffff'
}));
