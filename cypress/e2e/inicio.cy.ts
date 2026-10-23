
describe('Unison Encuentra - Inicio de sesión', () => {
  beforeEach(() => {
    cy.visit('/')
  })

  it('muestra la identidad de Unison Encuentra', () => {
    cy.contains(/UNISON/i).should('be.visible')
    cy.contains(/Encuentra/i).should('be.visible')
  })

  it('muestra el formulario de inicio de sesión', () => {
    cy.contains(/Iniciar sesión/i).should('be.visible')
    cy.contains(/cuenta institucional/i).should('be.visible')
  })

  it('muestra el botón de Microsoft', () => {
  cy.contains(/Continuar con Microsoft/i)
    .should('be.visible')
})


it('muestra el acceso institucional en pantalla móvil', () => {
  cy.viewport(390, 844)
  cy.visit('/')

  cy.contains(/Iniciar sesión/i).should('be.visible')
  cy.contains(/Continuar con Microsoft/i).should('be.visible')
})

it('mantiene visible el botón de Microsoft en escritorio', () => {
  cy.viewport(1280, 800)
  cy.visit('/')

  cy.contains(/Continuar con Microsoft/i)
    .should('be.visible')
})


it('redirige al inicio de sesión si no hay sesión', () => {
  cy.visit('/')

  cy.location('pathname').should('include', '/sign-in')

  cy.contains(/Iniciar sesión/i).should('be.visible')
})

it('mantiene disponible el acceso institucional', () => {
  cy.visit('/sign-in')

  cy.contains(/Continuar con Microsoft/i)
    .should('be.visible')
    .and('not.be.disabled')
})

})
