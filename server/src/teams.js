// In each team, the first names bat first and the LAST FIVE bowl.
const team = (name, players) => ({ name, players: players.split(', ') })

export const TEAMS = [
  team('India', 'Abhishek Sharma, Vaibhav Sooryavanshi, Ishan Kishan, Tilak Varma, Shreyas Iyer, Shivam Dube, Axar Patel, Arshdeep Singh, Mohammed Siraj, Varun Chakaravarthy, Prince Yadav'),
  team('Australia', 'Travis Head, Mitchell Marsh, Josh Inglis, Cameron Green, Tim David, Glenn Maxwell, Marcus Stoinis, Cooper Connolly, Xavier Bartlett, Nathan Ellis, Adam Zampa'),
  team('England', 'Phil Salt, Jos Buttler, Jacob Bethell, Harry Brook, Tom Banton, Sam Curran, Will Jacks, Jofra Archer, Adil Rashid, Jamie Overton, Liam Dawson'),
  team('South Africa', 'Quinton de Kock, Aiden Markram, Ryan Rickelton, Dewald Brevis, David Miller, Tristan Stubbs, Marco Jansen, Keshav Maharaj, Kagiso Rabada, Lungi Ngidi, Anrich Nortje'),
  team('New Zealand', 'Tim Seifert, Finn Allen, Rachin Ravindra, Glenn Phillips, Mark Chapman, Daryl Mitchell, Mitchell Santner, Matt Henry, Lockie Ferguson, Jacob Duffy, Ish Sodhi'),
  team('Pakistan', 'Sahibzada Farhan, Saim Ayub, Babar Azam, Salman Ali Agha, Fakhar Zaman, Usman Khan, Shadab Khan, Mohammad Nawaz, Shaheen Shah Afridi, Naseem Shah, Abrar Ahmed'),
  team('West Indies', 'Brandon King, Shai Hope, Shimron Hetmyer, Rovman Powell, Sherfane Rutherford, Roston Chase, Jason Holder, Romario Shepherd, Akeal Hosein, Gudakesh Motie, Shamar Joseph'),
  team('Sri Lanka', 'Pathum Nissanka, Kusal Mendis, Kusal Perera, Kamindu Mendis, Charith Asalanka, Janith Liyanage, Dasun Shanaka, Dunith Wellalage, Maheesh Theekshana, Dushmantha Chameera, Matheesha Pathirana'),
  team('Afghanistan', 'Rahmanullah Gurbaz, Ibrahim Zadran, Sediqullah Atal, Darwish Rasooli, Azmatullah Omarzai, Gulbadin Naib, Mohammad Nabi, Rashid Khan, Noor Ahmad, Mujeeb Ur Rahman, Fazalhaq Farooqi'),
  team('Bangladesh', 'Tanzid Hasan, Parvez Hossain Emon, Litton Das, Saif Hassan, Towhid Hridoy, Jaker Ali, Mahedi Hasan, Rishad Hossain, Taskin Ahmed, Mustafizur Rahman, Tanzim Hasan'),
]

// Match 1: India v Australia, match 2: England v South Africa, and so on
export const fixture = cycle => {
  const i = ((cycle - 1) * 2) % TEAMS.length
  return [TEAMS[i], TEAMS[i + 1]]
}