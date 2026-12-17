import bounce from './bounce.mjs'
import draw from './draw.mjs'
import pop from './pop.mjs'
import pulse from './pulse.mjs'
import swing from './swing.mjs'

const RECIPES = new Map([draw, pop, bounce, pulse, swing].map(recipe => [recipe.id, recipe]))

export function listRecipes() {
  return [...RECIPES.values()]
}

export function getRecipe(id) {
  const recipe = RECIPES.get(id)
  if (!recipe) {
    const ids = [...RECIPES.keys()].join(', ')
    throw new Error(`未知配方 "${id}"，可用配方：${ids}`)
  }
  return recipe
}

export { RECIPES }